import type { Folder, Prisma } from "@prisma/client";

import { prisma } from "../config/prisma";

export interface ListFoldersFilter {
  userId: string;
  parentId?: string | null;
  sort: "name" | "createdAt";
  dir: "asc" | "desc";
  skip: number;
  take: number;
}

const sortColumns: Record<ListFoldersFilter["sort"], string> = {
  name: "name",
  createdAt: "createdAt",
};

/** Database access for folders. Business rules live in the folder service. */
export const folderRepository = {
  findByIdForUser(id: string, userId: string): Promise<Folder | null> {
    return prisma.folder.findFirst({ where: { id, userId } });
  },

  findLiveForUser(id: string, userId: string): Promise<Folder | null> {
    return prisma.folder.findFirst({ where: { id, userId, deletedAt: null } });
  },

  /** Case-insensitive duplicate-name check among live sibling folders. */
  findLiveByNameInParent(
    userId: string,
    parentId: string | null,
    name: string,
    excludeId?: string,
  ): Promise<Folder | null> {
    return prisma.folder.findFirst({
      where: {
        userId,
        parentId,
        deletedAt: null,
        name: { equals: name, mode: "insensitive" },
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
    });
  },

  create(data: Prisma.FolderUncheckedCreateInput): Promise<Folder> {
    return prisma.folder.create({ data });
  },

  rename(id: string, name: string): Promise<Folder> {
    return prisma.folder.update({ where: { id }, data: { name } });
  },

  async listLive(
    filter: ListFoldersFilter,
  ): Promise<{ folders: Folder[]; total: number }> {
    const where: Prisma.FolderWhereInput = {
      userId: filter.userId,
      deletedAt: null,
      ...(filter.parentId !== undefined ? { parentId: filter.parentId } : {}),
    };

    const [folders, total] = await prisma.$transaction([
      prisma.folder.findMany({
        where,
        orderBy: { [sortColumns[filter.sort]]: filter.dir },
        skip: filter.skip,
        take: filter.take,
      }),
      prisma.folder.count({ where }),
    ]);

    return { folders, total };
  },

  /**
   * All folders of a user, including trashed ones. Used to compute a folder
   * subtree for cascade deletion and permanent-delete checks (PRD §7.7).
   */
  listAllForUser(
    userId: string,
  ): Promise<Array<Pick<Folder, "id" | "parentId" | "deletedAt">>> {
    return prisma.folder.findMany({
      where: { userId },
      select: { id: true, parentId: true, deletedAt: true },
    });
  },
};
