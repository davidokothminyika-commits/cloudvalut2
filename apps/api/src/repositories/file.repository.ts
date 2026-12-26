import type { File, FileCategory, FileStatus, Prisma } from "@prisma/client";

import { prisma } from "../config/prisma";

export interface ListFilesFilter {
  userId: string;
  /** undefined = all folders; null = root only; string = that folder. */
  folderId?: string | null;
  category?: FileCategory;
  favorite?: boolean;
  search?: string;
  sort: "name" | "createdAt" | "size" | "mimeType";
  dir: "asc" | "desc";
  skip: number;
  take: number;
}

export interface ListTrashFilter {
  userId: string;
  category?: FileCategory;
  sort: "name" | "deletedAt" | "size" | "mimeType";
  dir: "asc" | "desc";
  skip: number;
  take: number;
}

/** A file row with the caller's favorite marker for response DTOs. */
export type FileWithFavorite = File & { favorites: Array<{ id: string }> };

const favoriteInclude = {
  favorites: { select: { id: true } },
} satisfies Prisma.FileInclude;

const sortColumns: Record<ListFilesFilter["sort"], string> = {
  name: "originalName",
  createdAt: "createdAt",
  size: "size",
  mimeType: "mimeType",
};

const trashSortColumns: Record<ListTrashFilter["sort"], string> = {
  name: "originalName",
  deletedAt: "deletedAt",
  size: "size",
  mimeType: "mimeType",
};

/** Escapes LIKE wildcards so search text is matched literally (PRD §7.3). */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export const fileRepository = {
  findByIdForUser(id: string, userId: string): Promise<FileWithFavorite | null> {
    return prisma.file.findFirst({
      where: { id, userId },
      include: favoriteInclude,
    });
  },

  findActiveByIdForUser(id: string, userId: string): Promise<FileWithFavorite | null> {
    return prisma.file.findFirst({
      where: { id, userId, status: "ACTIVE" },
      include: favoriteInclude,
    });
  },

  findActiveByName(userId: string, name: string, folderId: string | null): Promise<File | null> {
    return prisma.file.findFirst({
      where: {
        userId,
        folderId,
        status: "ACTIVE",
        originalName: { equals: name, mode: "insensitive" },
      },
    });
  },

  /** Active-file name conflict check in one folder, optionally excluding a file. */
  findActiveByNameInFolder(
    userId: string,
    folderId: string | null,
    name: string,
    excludeId?: string,
  ): Promise<{ id: string } | null> {
    return prisma.file.findFirst({
      where: {
        userId,
        folderId,
        status: "ACTIVE",
        originalName: { equals: name, mode: "insensitive" },
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
  },

  async listActive(
    filter: ListFilesFilter,
  ): Promise<{ files: FileWithFavorite[]; total: number }> {
    const where: Prisma.FileWhereInput = {
      userId: filter.userId,
      status: "ACTIVE",
      ...(filter.folderId !== undefined ? { folderId: filter.folderId } : {}),
      ...(filter.category !== undefined ? { category: filter.category } : {}),
      ...(filter.favorite === true
        ? { favorites: { some: { userId: filter.userId } } }
        : {}),
      ...(filter.favorite === false
        ? { favorites: { none: { userId: filter.userId } } }
        : {}),
      ...(filter.search !== undefined
        ? {
            originalName: {
              contains: escapeLikePattern(filter.search),
              mode: "insensitive",
            },
          }
        : {}),
    };

    const [files, total] = await prisma.$transaction([
      prisma.file.findMany({
        where,
        include: favoriteInclude,
        orderBy: { [sortColumns[filter.sort]]: filter.dir },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.file.count({ where }),
    ]);

    return { files, total };
  },

  listRecent(userId: string, limit: number): Promise<FileWithFavorite[]> {
    return prisma.file.findMany({
      where: { userId, status: "ACTIVE" },
      include: favoriteInclude,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  async listTrashed(
    filter: ListTrashFilter,
  ): Promise<{ files: FileWithFavorite[]; total: number }> {
    const where: Prisma.FileWhereInput = {
      userId: filter.userId,
      status: "TRASHED",
      ...(filter.category !== undefined ? { category: filter.category } : {}),
    };

    const [files, total] = await prisma.$transaction([
      prisma.file.findMany({
        where,
        include: favoriteInclude,
        orderBy: { [trashSortColumns[filter.sort]]: filter.dir },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.file.count({ where }),
    ]);

    return { files, total };
  },

  /** First batch of trashed files for the purge path, oldest first. */
  listTrashedBatch(userId: string, take: number): Promise<File[]> {
    return prisma.file.findMany({
      where: { userId, status: "TRASHED" },
      orderBy: { deletedAt: "asc" },
      take,
    });
  },

  create(data: Prisma.FileUncheckedCreateInput): Promise<File> {
    return prisma.file.create({ data });
  },

  updateStatus(
    id: string,
    status: FileStatus,
    deletedAt: Date | null,
  ): Promise<FileWithFavorite> {
    return prisma.file.update({
      where: { id },
      data: { status, deletedAt },
      include: favoriteInclude,
    });
  },

  rename(id: string, originalName: string, extension: string): Promise<FileWithFavorite> {
    return prisma.file.update({
      where: { id },
      data: { originalName, extension },
      include: favoriteInclude,
    });
  },

  move(id: string, folderId: string | null): Promise<FileWithFavorite> {
    return prisma.file.update({
      where: { id },
      data: { folderId },
      include: favoriteInclude,
    });
  },

  restore(id: string, folderId: string | null): Promise<FileWithFavorite> {
    return prisma.file.update({
      where: { id },
      data: { status: "ACTIVE", deletedAt: null, folderId },
      include: favoriteInclude,
    });
  },

  /**
   * Locks the owning user row before any quota-affecting change (PRD §7.1).
   * The lock must be taken inside an interactive transaction.
   */
  async lockUserForUpdate(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<{ id: string; storageUsedBytes: bigint } | null> {
    const rows = await tx.$queryRaw<Array<{ id: string; storageUsedBytes: bigint }>>`
      SELECT id, "storageUsedBytes"
      FROM "users"
      WHERE id = CAST(${userId} AS uuid)
      FOR UPDATE
    `;
    return rows[0] ?? null;
  },
};
