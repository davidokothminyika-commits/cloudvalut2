import type { Prisma } from "@prisma/client";

import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";

/**
 * Records user activity events (PRD §6.3). Activity recording is best effort:
 * a logging failure never fails the file operation that triggered it.
 */
export const activityLogService = {
  async record(
    userId: string,
    action: string,
    entityType: string,
    entityId: string | null,
    metadata?: Prisma.InputJsonValue,
  ): Promise<void> {
    try {
      await prisma.activityLog.create({
        data: { userId, action, entityType, entityId, metadata },
      });
    } catch (error) {
      logger.error({ err: error, userId, action }, "Could not record activity log");
    }
  },
};
