import {
  MAX_FOLDER_DEPTH,
  type CreateFolderInput,
  type FolderDto,
  type ListFoldersQuery,
  type PaginationMeta,
  type RenameFolderInput,
} from "@cloudvault/shared";
import { Prisma, type Folder } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { folderRepository } from "../../repositories/folder.repository";
import { AppError } from "../../utils/app-error";
import { activityLogService } from "../activity/activity-log.service";

export function toFolderDto(folder: Folder): FolderDto {
  return {
    id: folder.id,
    name: folder.name,
    parentId: folder.parentId,
    depth: folder.depth,
    createdAt: folder.createdAt.toISOString(),
    updatedAt: folder.updatedAt.toISOString(),
    deletedAt: folder.deletedAt?.toISOString() ?? null,
  };
}

export interface ListFoldersResult {
  folders: FolderDto[];
  meta: PaginationMeta;
}

/** All ids in the subtree rooted at `rootId`, from any folder list. */
function collectSubtreeIds(
  rootId: string,
  folders: Array<{ id: string; parentId: string | null }>,
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const folder of folders) {
    if (folder.parentId === null) {
      continue;
    }
    const list = childrenByParent.get(folder.parentId) ?? [];
    list.push(folder.id);
    childrenByParent.set(folder.parentId, list);
  }

  const ids = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const child of childrenByParent.get(current) ?? []) {
      if (!ids.has(child)) {
        ids.add(child);
        queue.push(child);
      }
    }
  }
  return ids;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export const folderService = {
  /** Creates a folder, enforcing depth, ownership and sibling name uniqueness (PRD §7.7). */
  async createFolder(userId: string, input: CreateFolderInput): Promise<FolderDto> {
    const parentId = input.parentId ?? null;
    let depth = 0;

    if (parentId !== null) {
      const parent = await folderRepository.findLiveForUser(parentId, userId);
      if (parent === null) {
        throw AppError.notFound("Folder not found");
      }
      depth = parent.depth + 1;
    }

    if (depth > MAX_FOLDER_DEPTH) {
      throw AppError.folderDepthExceeded(
        `Folders can be nested at most ${MAX_FOLDER_DEPTH} levels deep`,
      );
    }

    const duplicate = await folderRepository.findLiveByNameInParent(
      userId,
      parentId,
      input.name,
    );
    if (duplicate !== null) {
      throw AppError.fileNameConflict(`A folder named "${input.name}" already exists here`);
    }

    let folder: Folder;
    try {
      folder = await folderRepository.create({
        userId,
        parentId,
        name: input.name,
        depth,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw AppError.fileNameConflict(`A folder named "${input.name}" already exists here`);
      }
      throw error;
    }

    await activityLogService.record(userId, "FOLDER_CREATED", "folder", folder.id, {
      name: folder.name,
    });
    return toFolderDto(folder);
  },

  async listFolders(userId: string, query: ListFoldersQuery): Promise<ListFoldersResult> {
    const parentId =
      query.parentId === undefined ? undefined : query.parentId === "root" ? null : query.parentId;

    const skip = (query.page - 1) * query.pageSize;
    const { folders, total } = await folderRepository.listLive({
      userId,
      ...(parentId !== undefined ? { parentId } : {}),
      sort: query.sort,
      dir: query.dir,
      skip,
      take: query.pageSize,
    });

    return {
      folders: folders.map(toFolderDto),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  },

  async getFolder(userId: string, folderId: string): Promise<FolderDto> {
    const folder = await folderRepository.findLiveForUser(folderId, userId);
    if (folder === null) {
      throw AppError.notFound("Folder not found");
    }
    return toFolderDto(folder);
  },

  /** Renames a live folder. Folder moves are out of scope in v1.0 (PRD §7.7). */
  async renameFolder(
    userId: string,
    folderId: string,
    input: RenameFolderInput,
  ): Promise<FolderDto> {
    const folder = await folderRepository.findLiveForUser(folderId, userId);
    if (folder === null) {
      throw AppError.notFound("Folder not found");
    }

    const duplicate = await folderRepository.findLiveByNameInParent(
      userId,
      folder.parentId,
      input.name,
      folder.id,
    );
    if (duplicate !== null) {
      throw AppError.fileNameConflict(`A folder named "${input.name}" already exists here`);
    }

    let updated: Folder;
    try {
      updated = await folderRepository.rename(folder.id, input.name);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw AppError.fileNameConflict(`A folder named "${input.name}" already exists here`);
      }
      throw error;
    }

    await activityLogService.record(userId, "FOLDER_RENAMED", "folder", updated.id, {
      name: updated.name,
      previousName: folder.name,
    });
    return toFolderDto(updated);
  },

  /**
   * Soft-deletes a folder, every descendant folder and every active file in
   * the subtree (PRD §7.7). Trashed files keep their folderId and quota.
   */
  async deleteFolder(userId: string, folderId: string): Promise<FolderDto> {
    const folder = await folderRepository.findByIdForUser(folderId, userId);
    if (folder === null) {
      throw AppError.notFound("Folder not found");
    }
    if (folder.deletedAt !== null) {
      return toFolderDto(folder);
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const allFolders = await tx.folder.findMany({
        where: { userId },
        select: { id: true, parentId: true },
      });
      const subtreeIds = Array.from(collectSubtreeIds(folder.id, allFolders));

      await tx.folder.updateMany({
        where: { userId, id: { in: subtreeIds }, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.file.updateMany({
        where: { userId, folderId: { in: subtreeIds }, status: "ACTIVE" },
        data: { status: "TRASHED", deletedAt: now },
      });

      return tx.folder.findUniqueOrThrow({ where: { id: folder.id } });
    });

    await activityLogService.record(userId, "FOLDER_DELETED", "folder", updated.id, {
      name: updated.name,
    });
    return toFolderDto(updated);
  },

  /**
   * Permanently deletes an empty folder (PRD §7.7). Any active or trashed
   * descendant folder or file makes the folder non-empty (409 FOLDER_NOT_EMPTY).
   */
  async permanentlyDeleteFolder(
    userId: string,
    folderId: string,
  ): Promise<{ id: string }> {
    const result = await prisma.$transaction(async (tx) => {
      const folder = await tx.folder.findFirst({ where: { id: folderId, userId } });
      if (folder === null) {
        throw AppError.notFound("Folder not found");
      }

      const allFolders = await tx.folder.findMany({
        where: { userId },
        select: { id: true, parentId: true },
      });
      const subtreeIds = Array.from(collectSubtreeIds(folder.id, allFolders));
      const hasChildFolder = subtreeIds.some((id) => id !== folder.id);
      const fileCount = await tx.file.count({
        where: { userId, folderId: { in: subtreeIds } },
      });

      if (hasChildFolder || fileCount > 0) {
        throw AppError.folderNotEmpty();
      }

      await tx.folder.delete({ where: { id: folder.id } });
      return folder;
    });

    await activityLogService.record(
      userId,
      "FOLDER_DELETED_PERMANENT",
      "folder",
      result.id,
      { name: result.name },
    );
    return { id: result.id };
  },
};
