import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { notificationController } from "../controllers/notification.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const notificationRouter = Router();

notificationRouter.use(authenticate, authenticatedRateLimiter);

notificationRouter.get(
  "/",
  validate({ query: listNotificationsQuerySchema }),
  asyncHandler((req, res) => notificationController.list(req, res)),
);

notificationRouter.get(
  "/unread-count",
  asyncHandler((req, res) => notificationController.unreadCount(req, res)),
);

notificationRouter.patch(
  "/read-all",
  asyncHandler((req, res) => notificationController.markAllRead(req, res)),
);

notificationRouter.patch(
  "/:id/read",
  validate({ params: notificationIdParamsSchema }),
  asyncHandler((req, res) => notificationController.markRead(req, res)),
);

notificationRouter.delete(
  "/:id",
  validate({ params: notificationIdParamsSchema }),
  asyncHandler((req, res) => notificationController.delete(req, res)),
);