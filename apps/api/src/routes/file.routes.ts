import {
  fileIdParamsSchema,
  listFilesQuerySchema,
  moveFileSchema,
  recentFilesQuerySchema,
  searchFilesQuerySchema,
  updateFileSchema,
  uploadFilesBodySchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { fileController } from "../controllers/file.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { uploadFilesMiddleware } from "../middleware/upload";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const fileRouter = Router();

fileRouter.use(authenticate, authenticatedRateLimiter);

fileRouter.post(
  "/files",
  uploadFilesMiddleware,
  validate({ body: uploadFilesBodySchema }),
  asyncHandler((req, res) => fileController.upload(req, res)),
);

fileRouter.get(
  "/files",
  validate({ query: listFilesQuerySchema }),
  asyncHandler((req, res) => fileController.list(req, res)),
);

// Static /files/* routes must be registered before /files/:id.
fileRouter.get(
  "/files/recent",
  validate({ query: recentFilesQuerySchema }),
  asyncHandler((req, res) => fileController.recent(req, res)),
);

fileRouter.get(
  "/files/search",
  validate({ query: searchFilesQuerySchema }),
  asyncHandler((req, res) => fileController.search(req, res)),
);

fileRouter.get(
  "/files/:id",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => fileController.details(req, res)),
);

fileRouter.get(
  "/files/:id/download",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res, next) => fileController.download(req, res, next)),
);

fileRouter.get(
  "/files/:id/preview",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res, next) => fileController.preview(req, res, next)),
);

fileRouter.patch(
  "/files/:id",
  validate({ params: fileIdParamsSchema, body: updateFileSchema }),
  asyncHandler((req, res) => fileController.rename(req, res)),
);

fileRouter.patch(
  "/files/:id/move",
  validate({ params: fileIdParamsSchema, body: moveFileSchema }),
  asyncHandler((req, res) => fileController.move(req, res)),
);

fileRouter.post(
  "/files/:id/restore",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => fileController.restore(req, res)),
);

fileRouter.delete(
  "/files/:id/permanent",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => fileController.permanentDelete(req, res)),
);

fileRouter.delete(
  "/files/:id",
  validate({ params: fileIdParamsSchema }),
  asyncHandler((req, res) => fileController.deleteFile(req, res)),
);
