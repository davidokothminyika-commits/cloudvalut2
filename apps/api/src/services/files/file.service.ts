import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";

import {
  MAX_UPLOAD_FILES_PER_REQUEST,
  type FileDto,
  type ListFavoritesQuery,
  type ListFilesQuery,
  type ListTrashQuery,
  type MoveFileInput,
  type PaginationMeta,
  type RecentFilesQuery,
  type SearchFilesQuery,
  type TrashedFileDto,
  type TrashPaginationMeta,
  type TrashPurgeResult,
  type UpdateFileInput,
} from "@cloudvault/shared";
import { Prisma, type File as FileRecord } from "@prisma/client";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";
import { favoriteRepository } from "../../repositories/favorite.repository";
import {
  fileRepository,
  type FileWithFavorite,
} from "../../repositories/file.repository";
import { folderRepository } from "../../repositories/folder.repository";
import { AppError } from "../../utils/app-error";
import { activityLogService } from "../activity/activity-log.service";
import { notificationService } from "../notification/notification.service";
import { storageService } from "../storage";
import {
  isPreviewableMimeType,
  validateRenameExtension,
  validateUploadedFile,
} from "../storage/file-validation";
import { resolveStorageLimitBytes } from "../storage/quota.service";

export function toFileDto(file: FileWithFavorite | FileRecord): FileDto {
  const favorites = "favorites" in file ? file.favorites : [];
  return {
    id: file.id,
    name: file.originalName,
    folderId: file.folderId,
    mimeType: file.mimeType,
    extension: file.extension,
    category: file.category,
    size: Number(file.size),
    checksum: file.checksum,
    status: file.status,
    favorite: favorites.length > 0,
    createdAt: file.createdAt.toISOString(),
    updatedAt: file.updatedAt.toISOString(),
    deletedAt: file.deletedAt?.toISOString() ?? null,
  };
}

interface PreparedUpload {
  originalName: string;
  extension: string;
  mimeType: string;
  category: FileRecord["category"];
  size: number;
  checksum: string;
  storageName: string;
  storageKey: string;
  tempPath: string;
}

function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("error", reject);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function prepareUpload(
  file: Express.Multer.File,
  userId: string,
): Promise<PreparedUpload> {
  const info = await stat(file.path);
  const size = info.size;

  if (size === 0) {
    throw AppError.badRequest("Empty files cannot be uploaded", {
      files: "The file is empty",
    });
  }
  if (size > env.MAX_FILE_SIZE) {
    throw AppError.fileTooLarge(
      `Each file must be at most ${Math.floor(env.MAX_FILE_SIZE / (1024 * 1024))} MB`,
    );
  }

  const validated = await validateUploadedFile(file.path, file.originalname);

  const checksum = await sha256File(file.path);
  const storageName = `${randomUUID()}.${validated.extension}`;

  return {
    ...validated,
    size,
    checksum,
    storageName,
    storageKey: `files/${userId}/${storageName}`,
    tempPath: file.path,
  };
}

async function deleteObjectsBestEffort(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map((key) =>
      storageService.delete(key).catch((error: unknown) => {
        logger.error({ err: error, storageKey: key }, "Could not remove stored object");
      }),
    ),
  );
}

export interface ListFilesResult {
  files: FileDto[];
  meta: PaginationMeta;
}

export interface FileStreamResult {
  kind: "stream";
  file: FileRecord;
  stream: Readable;
  mimeType: string;
  disposition: "inline" | "attachment";
  etag: string;
  status: 200 | 206;
  contentLength: number;
  contentRange?: string;
}

export interface FileNotModifiedResult {
  kind: "not-modified";
  etag: string;
}

export interface FileRangeNotSatisfiableResult {
  kind: "range-not-satisfiable";
  etag: string;
  size: number;
}

export type FileStreamOutcome =
  | FileStreamResult
  | FileNotModifiedResult
  | FileRangeNotSatisfiableResult;

function etagMatches(header: string, etag: string): boolean {
  return header
    .split(",")
    .map((value) => value.trim())
    .some((value) => value === "*" || value.replace(/^W\//, "") === etag);
}

type ParsedRange = { start: number; end: number } | "unsatisfiable";

/**
 * Parses a single `Range: bytes=...` header. Invalid or multi-range headers
 * are ignored (full response is served); unsatisfiable ranges return 416.
 */
function parseRange(header: string, size: number): ParsedRange | null {
  const trimmed = header.trim();
  if (!trimmed.startsWith("bytes=") || trimmed.includes(",")) {
    return null;
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(trimmed);
  if (match === null) {
    return null;
  }

  const startText = match[1] ?? "";
  const endText = match[2] ?? "";
  if (startText === "" && endText === "") {
    return null;
  }

  if (startText === "") {
    // Suffix range: last N bytes.
    const suffix = Number(endText);
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size === 0) {
      return "unsatisfiable";
    }
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }

  const start = Number(startText);
  if (!Number.isSafeInteger(start) || start < 0 || start >= size) {
    return "unsatisfiable";
  }

  if (endText === "") {
    return { start, end: size - 1 };
  }

  const end = Number(endText);
  if (!Number.isSafeInteger(end) || end < start) {
    return "unsatisfiable";
  }

  return { start, end: Math.min(end, size - 1) };
}

function parseExpectedUpdatedAt(header: string | undefined): number | undefined {
  if (header === undefined) {
    return undefined;
  }
  const parsed = Date.parse(header);
  if (Number.isNaN(parsed)) {
    throw AppError.badRequest("X-Expected-Updated-At must be an ISO timestamp", {
      updatedAt: "Send the file updatedAt timestamp in X-Expected-Updated-At",
    });
  }
  return parsed;
}

function assertFresh(file: FileRecord, expectedUpdatedAt: number | undefined): void {
  if (
    expectedUpdatedAt !== undefined &&
    file.updatedAt.getTime() !== expectedUpdatedAt
  ) {
    throw AppError.conflict("This file changed since it was loaded. Reload and try again.");
  }
}

function daysRemainingInTrash(deletedAt: Date): number {
  const retentionMs = env.TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const remainingMs = deletedAt.getTime() + retentionMs - Date.now();
  return Math.max(
    0,
    Math.min(env.TRASH_RETENTION_DAYS, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))),
  );
}

interface ActiveFileFilter {
  folderId?: string;
  category?: ListFilesQuery["category"];
  favorite?: boolean;
  q?: string;
  sort: "name" | "createdAt" | "size" | "mimeType";
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
}

async function listActiveFiles(
  userId: string,
  filter: ActiveFileFilter,
): Promise<ListFilesResult> {
  // undefined = all folders, null = root, string = one owned live folder.
  let folderId: string | null | undefined = undefined;
  if (filter.folderId !== undefined) {
    if (filter.folderId === "root") {
      folderId = null;
    } else {
      const folder = await folderRepository.findLiveForUser(filter.folderId, userId);
      if (folder === null) {
        throw AppError.notFound("Folder not found");
      }
      folderId = filter.folderId;
    }
  }

  const skip = (filter.page - 1) * filter.pageSize;
  const { files, total } = await fileRepository.listActive({
    userId,
    ...(folderId !== undefined ? { folderId } : {}),
    ...(filter.category !== undefined ? { category: filter.category } : {}),
    ...(filter.favorite !== undefined ? { favorite: filter.favorite } : {}),
    ...(filter.q !== undefined ? { search: filter.q } : {}),
    sort: filter.sort,
    dir: filter.dir,
    skip,
    take: filter.pageSize,
  });

  return {
    files: files.map(toFileDto),
    meta: {
      page: filter.page,
      pageSize: filter.pageSize,
      total,
      totalPages: Math.ceil(total / filter.pageSize),
    },
  };
}

/**
 * Deletes the stored object, then removes the row and releases quota inside a
 * transaction under the User row lock (PRD §7.9). The row is only deleted after
 * the object is gone, so a storage failure leaves the file in Trash for retry.
 */
async function purgeTrashedFile(
  userId: string,
  file: FileRecord,
): Promise<{ purged: boolean; freedBytes: number }> {
  await storageService.delete(file.storageKey);

  return prisma.$transaction(async (tx) => {
    const locked = await fileRepository.lockUserForUpdate(tx, userId);
    if (locked === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const current = await tx.file.findFirst({
      where: { id: file.id, userId, status: "TRASHED" },
      select: { id: true, size: true },
    });
    if (current === null) {
      // Another request or job already purged this file.
      return { purged: false, freedBytes: 0 };
    }

    await tx.file.delete({ where: { id: current.id } });
    await tx.user.update({
      where: { id: userId },
      data: { storageUsedBytes: { decrement: current.size } },
    });

    return { purged: true, freedBytes: Number(current.size) };
  });
}

export const fileService = {
  /** Uploads one batch of validated files under the user quota lock (PRD §7.1). */
  async uploadFiles(
    userId: string,
    uploaded: Express.Multer.File[],
    folderId: string | null = null,
  ): Promise<FileDto[]> {
    if (uploaded.length === 0) {
      throw AppError.badRequest("Choose at least one file to upload", {
        files: "No files were sent",
      });
    }
    if (uploaded.length > MAX_UPLOAD_FILES_PER_REQUEST) {
      throw AppError.badRequest(
        `You can upload at most ${MAX_UPLOAD_FILES_PER_REQUEST} files at a time`,
        { files: `Use at most ${MAX_UPLOAD_FILES_PER_REQUEST} files in one request` },
      );
    }

    if (folderId !== null) {
      const folder = await folderRepository.findLiveForUser(folderId, userId);
      if (folder === null) {
        throw AppError.notFound("Folder not found");
      }
    }

    const seenNames = new Set<string>();
    const prepared: PreparedUpload[] = [];

    for (const file of uploaded) {
      const item = await prepareUpload(file, userId);
      const nameKey = item.originalName.toLowerCase();
      if (seenNames.has(nameKey)) {
        throw AppError.fileNameConflict(
          `Two files in this upload have the name "${item.originalName}"`,
        );
      }
      seenNames.add(nameKey);
      prepared.push(item);
    }

    const totalSize = prepared.reduce((sum, item) => sum + item.size, 0);
    const writtenKeys: string[] = [];

    try {
      for (const item of prepared) {
        await storageService.put(
          item.storageKey,
          createReadStream(item.tempPath),
          { contentType: item.mimeType },
        );
        writtenKeys.push(item.storageKey);
      }

      const created = await prisma.$transaction(async (tx) => {
        const locked = await fileRepository.lockUserForUpdate(tx, userId);
        if (locked === null) {
          throw AppError.unauthenticated("Your session expired. Log in again.");
        }

        const usedBytes = Number(locked.storageUsedBytes);
        const limitBytes = await resolveStorageLimitBytes(userId, tx);
        const availableBytes = Math.max(0, limitBytes - usedBytes);
        if (usedBytes + totalSize > limitBytes) {
          throw AppError.storageQuotaExceeded(totalSize, availableBytes);
        }

        for (const item of prepared) {
          const duplicate = await tx.file.findFirst({
            where: {
              userId,
              folderId,
              status: "ACTIVE",
              originalName: { equals: item.originalName, mode: "insensitive" },
            },
            select: { id: true },
          });
          if (duplicate !== null) {
            throw AppError.fileNameConflict(
              `A file named "${item.originalName}" already exists`,
            );
          }
        }

        const rows: FileRecord[] = [];
        for (const item of prepared) {
          rows.push(
            await tx.file.create({
              data: {
                userId,
                folderId,
                originalName: item.originalName,
                storageName: item.storageName,
                storageKey: item.storageKey,
                mimeType: item.mimeType,
                extension: item.extension,
                category: item.category,
                size: BigInt(item.size),
                checksum: item.checksum,
                status: "ACTIVE",
              },
            }),
          );
        }

        await tx.user.update({
          where: { id: userId },
          data: { storageUsedBytes: { increment: BigInt(totalSize) } },
        });

        return rows;
      });

      // Side effects are best effort and never fail a committed upload.
      try {
        await notificationService.create({
          userId,
          type: "FILE_UPLOADED",
          title: created.length === 1 ? "File uploaded" : "Files uploaded",
          message:
            created.length === 1
              ? `${created[0]!.originalName} was uploaded to your vault.`
              : `${created.length} files were uploaded to your vault.`,
        });
      } catch (error) {
        logger.error({ err: error, userId }, "Could not create file upload notification");
      }

      for (const row of created) {
        await activityLogService.record(userId, "FILE_UPLOADED", "file", row.id, {
          name: row.originalName,
          size: Number(row.size),
        });
      }

      const usage = await prisma.user.findUnique({
        where: { id: userId },
        select: { storageUsedBytes: true },
      });
      const limitBytes = await resolveStorageLimitBytes(userId);
      if (usage !== null && Number(usage.storageUsedBytes) >= limitBytes) {
        await notificationService.notifyStorageLimitReached(userId);
      }

      return created.map(toFileDto);
    } catch (error) {
      await deleteObjectsBestEffort(writtenKeys);

      if (error instanceof AppError && error.code === "STORAGE_QUOTA_EXCEEDED") {
        await notificationService.notifyStorageLimitReached(userId);
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw AppError.fileNameConflict();
      }

      throw error;
    }
  },

  /** Lists the caller's active files with filtering, search and pagination (PRD §7.3). */
  async listFiles(userId: string, query: ListFilesQuery): Promise<ListFilesResult> {
    return listActiveFiles(userId, {
      ...(query.folderId !== undefined ? { folderId: query.folderId } : {}),
      ...(query.category !== undefined ? { category: query.category } : {}),
      ...(query.favorite !== undefined ? { favorite: query.favorite } : {}),
      ...(query.q !== undefined ? { q: query.q } : {}),
      sort: query.sort,
      dir: query.dir,
      page: query.page,
      pageSize: query.pageSize,
    });
  },

  /** GET /files/search: active files only, search text required (PRD §7.3). */
  async searchFiles(
    userId: string,
    query: SearchFilesQuery,
  ): Promise<ListFilesResult> {
    return listActiveFiles(userId, {
      ...(query.folderId !== undefined ? { folderId: query.folderId } : {}),
      ...(query.category !== undefined ? { category: query.category } : {}),
      q: query.q,
      sort: query.sort,
      dir: query.dir,
      page: query.page,
      pageSize: query.pageSize,
    });
  },

  /** GET /files/recent: newest active files across all folders. */
  async listRecentFiles(userId: string, query: RecentFilesQuery): Promise<FileDto[]> {
    const files = await fileRepository.listRecent(userId, query.limit);
    return files.map(toFileDto);
  },

  /** GET /favorites: active favorited files only; trashed files stay hidden (PRD §7.8). */
  async listFavorites(
    userId: string,
    query: ListFavoritesQuery,
  ): Promise<ListFilesResult> {
    return listActiveFiles(userId, {
      favorite: true,
      ...(query.category !== undefined ? { category: query.category } : {}),
      ...(query.q !== undefined ? { q: query.q } : {}),
      sort: query.sort,
      dir: query.dir,
      page: query.page,
      pageSize: query.pageSize,
    });
  },

  /** Returns metadata for one active file owned by the caller. Others get 404. */
  async getFile(userId: string, fileId: string): Promise<FileDto> {
    const file = await fileRepository.findActiveByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    return toFileDto(file);
  },

  /**
   * Opens a file stream for download or preview. Supports ETag/If-None-Match
   * and single-range requests; never buffers the whole object (PRD §7.5).
   */
  async openFileStream(
    userId: string,
    fileId: string,
    mode: "download" | "preview",
    options: { rangeHeader?: string; ifNoneMatch?: string } = {},
  ): Promise<FileStreamOutcome> {
    const file = await fileRepository.findActiveByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }

    const stored = await storageService.stat(file.storageKey);
    if (!stored.exists) {
      logger.error({ fileId: file.id }, "File row exists but the storage object is missing");
      throw AppError.notFound("File not found");
    }

    const etag = `"${file.checksum}"`;
    if (options.ifNoneMatch !== undefined && etagMatches(options.ifNoneMatch, etag)) {
      return { kind: "not-modified", etag };
    }

    if (stored.size !== Number(file.size)) {
      logger.warn(
        { fileId: file.id, dbSize: Number(file.size), storedSize: stored.size },
        "File size differs between database and storage",
      );
    }

    const parsedRange =
      options.rangeHeader !== undefined ? parseRange(options.rangeHeader, stored.size) : null;

    if (parsedRange === "unsatisfiable") {
      return { kind: "range-not-satisfiable", etag, size: stored.size };
    }

    const object = await storageService.get(
      file.storageKey,
      parsedRange !== null ? { start: parsedRange.start, end: parsedRange.end } : undefined,
    );

    // SVG and non-previewable types are always served as attachments (PRD §7.1, §17.2).
    const disposition: "inline" | "attachment" =
      mode === "preview" && isPreviewableMimeType(file.mimeType) ? "inline" : "attachment";

    return {
      kind: "stream",
      file,
      stream: object.stream,
      mimeType: file.mimeType,
      disposition,
      etag,
      status: parsedRange !== null ? 206 : 200,
      contentLength:
        parsedRange !== null
          ? parsedRange.end - parsedRange.start + 1
          : stored.size,
      ...(parsedRange !== null
        ? { contentRange: `bytes ${parsedRange.start}-${parsedRange.end}/${stored.size}` }
        : {}),
    };
  },

  /** Records a download event after the stream was opened. */
  async recordDownload(userId: string, fileId: string): Promise<void> {
    const file = await fileRepository.findActiveByIdForUser(fileId, userId);
    if (file !== null) {
      await activityLogService.record(userId, "FILE_DOWNLOADED", "file", file.id, {
        name: file.originalName,
      });
    }
  },

  /**
   * Soft-deletes a file to Trash (PRD §7.9). Trashed files keep counting
   * toward storage, so no quota change is made. Deletion is idempotent.
   */
  async deleteFile(userId: string, fileId: string): Promise<FileDto> {
    const file = await fileRepository.findByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }

    if (file.status === "TRASHED") {
      return toFileDto(file);
    }

    const updated = await fileRepository.updateStatus(file.id, "TRASHED", new Date());
    await activityLogService.record(userId, "FILE_DELETED", "file", updated.id, {
      name: updated.originalName,
    });
    return toFileDto(updated);
  },

  /** Renames an active file after re-validating the extension (PRD §7.6). */
  async renameFile(
    userId: string,
    fileId: string,
    input: UpdateFileInput,
    expectedUpdatedAt?: string,
  ): Promise<FileDto> {
    const file = await fileRepository.findActiveByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    assertFresh(file, parseExpectedUpdatedAt(expectedUpdatedAt));

    const { extension } = validateRenameExtension(input.name, file.mimeType);

    const duplicate = await fileRepository.findActiveByNameInFolder(
      userId,
      file.folderId,
      input.name,
      file.id,
    );
    if (duplicate !== null) {
      throw AppError.fileNameConflict(`A file named "${input.name}" already exists here`);
    }

    let updated: FileWithFavorite;
    try {
      updated = await fileRepository.rename(file.id, input.name, extension);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw AppError.fileNameConflict(`A file named "${input.name}" already exists here`);
      }
      throw error;
    }

    await activityLogService.record(userId, "FILE_RENAMED", "file", updated.id, {
      name: updated.originalName,
      previousName: file.originalName,
    });
    return toFileDto(updated);
  },

  /** Moves an active file to a live folder or root (PRD §7.7). Quota is unchanged. */
  async moveFile(
    userId: string,
    fileId: string,
    input: MoveFileInput,
    expectedUpdatedAt?: string,
  ): Promise<FileDto> {
    const file = await fileRepository.findActiveByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    assertFresh(file, parseExpectedUpdatedAt(expectedUpdatedAt));

    const targetFolderId = input.folderId;
    if (targetFolderId !== null) {
      const folder = await folderRepository.findLiveForUser(targetFolderId, userId);
      if (folder === null) {
        throw AppError.notFound("Folder not found");
      }
    }

    if (file.folderId === targetFolderId) {
      return toFileDto(file);
    }

    const duplicate = await fileRepository.findActiveByNameInFolder(
      userId,
      targetFolderId,
      file.originalName,
      file.id,
    );
    if (duplicate !== null) {
      throw AppError.fileNameConflict(
        `A file named "${file.originalName}" already exists in the target folder`,
      );
    }

    let updated: FileWithFavorite;
    try {
      updated = await fileRepository.move(file.id, targetFolderId);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw AppError.fileNameConflict(
          `A file named "${file.originalName}" already exists in the target folder`,
        );
      }
      throw error;
    }

    await activityLogService.record(userId, "FILE_MOVED", "file", updated.id, {
      name: updated.originalName,
      fromFolderId: file.folderId,
      toFolderId: targetFolderId,
    });
    return toFileDto(updated);
  },

  /**
   * Restores a trashed file (PRD §7.9). Restoring never changes quota because
   * trashed files already count toward storageUsedBytes.
   */
  async restoreFile(userId: string, fileId: string): Promise<FileDto> {
    const file = await fileRepository.findByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    if (file.status === "ACTIVE") {
      return toFileDto(file);
    }

    let targetFolderId: string | null = null;
    if (file.folderId !== null) {
      const folder = await folderRepository.findByIdForUser(file.folderId, userId);
      if (folder === null) {
        // The original folder was permanently deleted; restore to root.
        targetFolderId = null;
      } else {
        if (folder.deletedAt !== null) {
          throw AppError.ancestorTrashed();
        }

        const allFolders = await folderRepository.listAllForUser(userId);
        const byId = new Map(allFolders.map((item) => [item.id, item]));
        let ancestorId = folder.parentId;
        while (ancestorId !== null) {
          const ancestor = byId.get(ancestorId);
          if (ancestor === undefined) {
            break;
          }
          if (ancestor.deletedAt !== null) {
            throw AppError.ancestorTrashed();
          }
          ancestorId = ancestor.parentId;
        }
        targetFolderId = folder.id;
      }
    }

    const duplicate = await fileRepository.findActiveByNameInFolder(
      userId,
      targetFolderId,
      file.originalName,
      file.id,
    );
    if (duplicate !== null) {
      throw AppError.fileNameConflict(
        `A file named "${file.originalName}" already exists in the target folder`,
      );
    }

    const updated = await fileRepository.restore(file.id, targetFolderId);

    try {
      await notificationService.create({
        userId,
        type: "FILE_RESTORED",
        title: "File restored",
        message: `${updated.originalName} was restored from Trash.`,
      });
    } catch (error) {
      logger.error({ err: error, userId, fileId: updated.id }, "Could not create restore notification");
    }

    await activityLogService.record(userId, "FILE_RESTORED", "file", updated.id, {
      name: updated.originalName,
    });
    return toFileDto(updated);
  },

  /** Lists the caller's trashed files with days remaining (PRD §7.9). */
  async listTrash(
    userId: string,
    query: ListTrashQuery,
  ): Promise<{ files: TrashedFileDto[]; meta: TrashPaginationMeta }> {
    const skip = (query.page - 1) * query.pageSize;
    const { files, total } = await fileRepository.listTrashed({
      userId,
      ...(query.category !== undefined ? { category: query.category } : {}),
      sort: query.sort,
      dir: query.dir,
      skip,
      take: query.pageSize,
    });

    return {
      files: files.map((file) => ({
        ...toFileDto(file),
        daysRemaining:
          file.deletedAt !== null ? daysRemainingInTrash(file.deletedAt) : 0,
      })),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
        retentionDays: env.TRASH_RETENTION_DAYS,
      },
    };
  },

  /** Permanently deletes one trashed file and releases its quota (PRD §7.9). */
  async permanentlyDeleteFile(
    userId: string,
    fileId: string,
  ): Promise<TrashPurgeResult> {
    const file = await fileRepository.findByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    if (file.status !== "TRASHED") {
      throw AppError.badRequest("Only files in Trash can be permanently deleted", {
        files: "Move the file to Trash first",
      });
    }

    const result = await purgeTrashedFile(userId, file);
    if (result.purged) {
      await activityLogService.record(
        userId,
        "FILE_DELETED_PERMANENT",
        "file",
        file.id,
        { name: file.originalName, size: result.freedBytes },
      );
    }

    return {
      deletedCount: result.purged ? 1 : 0,
      freedBytes: result.freedBytes,
      failedCount: 0,
    };
  },

  /**
   * Empties Trash using the same purge path as permanent deletion. Files are
   * processed oldest first in bounded batches. A storage failure keeps that
   * file in Trash for retry and never stops the other files (PRD §7.9).
   */
  async emptyTrash(userId: string): Promise<TrashPurgeResult> {
    let deletedCount = 0;
    let freedBytes = 0;
    let failedCount = 0;

    for (;;) {
      const batch = await fileRepository.listTrashedBatch(userId, 100);
      if (batch.length === 0) {
        break;
      }

      let processed = 0;
      for (const file of batch) {
        try {
          const result = await purgeTrashedFile(userId, file);
          processed += 1;
          if (result.purged) {
            deletedCount += 1;
            freedBytes += result.freedBytes;
          }
        } catch (error) {
          failedCount += 1;
          logger.error(
            { err: error, userId, fileId: file.id },
            "Could not permanently delete file while emptying Trash",
          );
        }
      }

      if (processed === 0) {
        break;
      }
    }

    if (deletedCount > 0) {
      await activityLogService.record(userId, "TRASH_EMPTIED", "file", null, {
        deletedCount,
        freedBytes,
      });
    }

    return { deletedCount, freedBytes, failedCount };
  },

  /** Favorites an active file once per user (PRD §7.8). */
  async addFavorite(
    userId: string,
    fileId: string,
  ): Promise<{ file: FileDto; created: boolean }> {
    const file = await fileRepository.findByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    if (file.status === "TRASHED") {
      throw AppError.fileTrashed();
    }

    const { created } = await favoriteRepository.add(userId, file.id);
    if (created) {
      await activityLogService.record(userId, "FILE_FAVORITED", "file", file.id, {
        name: file.originalName,
      });
    }
    return { file: { ...toFileDto(file), favorite: true }, created };
  },

  /** Removes a favorite. Idempotent when the file is not favorited. */
  async removeFavorite(userId: string, fileId: string): Promise<FileDto> {
    const file = await fileRepository.findByIdForUser(fileId, userId);
    if (file === null) {
      throw AppError.notFound("File not found");
    }

    await favoriteRepository.remove(userId, file.id);
    await activityLogService.record(userId, "FILE_UNFAVORITED", "file", file.id, {
      name: file.originalName,
    });
    return { ...toFileDto(file), favorite: false };
  },
};

