import type { NotificationType } from "@prisma/client";

import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";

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
