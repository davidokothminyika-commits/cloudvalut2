import { fileIdParamsSchema, listTrashQuerySchema } from "@cloudvault/shared";
import { Router } from "express";

import { trashController } from "../controllers/trash.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const trashRouter = Router();

trashRouter.use(authenticate, authenticatedRateLimiter);

trashRouter.get(
  "/trash",
  validate({ query: listTrashQuerySchema }),
  asyncHandler((req, res) => trashController.list(req, res)),
);

trashRouter.post(
  "/trash/:id/restore",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => trashController.restore(req, res)),
);

trashRouter.delete(
  "/trash/:id",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => trashController.permanentDelete(req, res)),
);

trashRouter.delete(
  "/trash",
  asyncHandler((req, res) => trashController.empty(req, res)),
);
