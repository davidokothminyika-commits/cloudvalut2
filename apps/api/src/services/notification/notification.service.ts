import type { NotificationType } from "@prisma/client";

import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
}

const STORAGE_LIMIT_DEDUP_MS = 24 * 60 * 60 * 1000;

/** In-app notifications belong to the user and never fail the main request. */
export const notificationService = {
  async create(input: NotificationInput): Promise<void> {
    await prisma.notification.create({ data: input });
  },

  /**
   * PRD §11: STORAGE_LIMIT_REACHED is created at most once per 24 hours per
   * user. Best effort; never throws to the caller.
   */
  async list(
    userId: string,
    query: { page: number; pageSize: number; unreadOnly?: boolean },
  ): Promise<{ notifications: Array<{ id: string; type: string; title: string; message: string; isRead: boolean; createdAt: Date }>; meta: { page: number; pageSize: number; total: number; totalPages: number } }> {
    const where: { userId: string; isRead?: boolean } = { userId };
    if (query.unreadOnly) where.isRead = false;
    const skip = (query.page - 1) * query.pageSize;
    const [rows, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: query.pageSize,
      }),
      prisma.notification.count({ where }),
    ]);
    return {
      notifications: rows,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  },

  async unreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  },

  async markRead(userId: string, id: string): Promise<void> {
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      throw AppError.notFound("Notification not found");
    }
  },

  async markAllRead(userId: string): Promise<void> {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  },

  async delete(userId: string, id: string): Promise<void> {
    const result = await prisma.notification.deleteMany({ where: { id, userId } });
    if (result.count === 0) {
      throw AppError.notFound("Notification not found");
    }
  },

  async notifyStorageLimitReached(userId: string): Promise<void> {
    try {
      const since = new Date(Date.now() - STORAGE_LIMIT_DEDUP_MS);
      const existing = await prisma.notification.findFirst({
        where: { userId, type: "STORAGE_LIMIT_REACHED", createdAt: { gte: since } },
        select: { id: true },
      });
      if (existing !== null) {
        return;
      }

      await prisma.notification.create({
        data: {
          userId,
          type: "STORAGE_LIMIT_REACHED",
          title: "Storage limit reached",
          message: "Your storage is full. Delete files or upgrade your plan to upload more.",
        },
      });
    } catch (error) {
      logger.error({ err: error, userId }, "Could not create storage limit notification");
    }
  },
};
