import { Prisma } from "@prisma/client";

import { prisma } from "../config/prisma";

/** Database access for file favorites. Unique (userId, fileId) per PRD §13.4. */
export const favoriteRepository = {
  /**
   * Adds a favorite once per user and file. Returns `created: false` when the
   * favorite already exists, which makes repeated requests idempotent.
   */
  async add(userId: string, fileId: string): Promise<{ created: boolean }> {
    const existing = await prisma.favorite.findUnique({
      where: { userId_fileId: { userId, fileId } },
      select: { id: true },
    });
    if (existing !== null) {
      return { created: false };
    }

    try {
      await prisma.favorite.create({ data: { userId, fileId } });
      return { created: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { created: false };
      }
      throw error;
    }
  },

  /** Removes a favorite. Idempotent when no favorite exists. */
  async remove(userId: string, fileId: string): Promise<void> {
    await prisma.favorite.deleteMany({ where: { userId, fileId } });
  },
};
