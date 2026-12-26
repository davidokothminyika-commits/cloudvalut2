import {
  createFolderSchema,
  folderFilesQuerySchema,
  folderIdParamsSchema,
  listFoldersQuerySchema,
  renameFolderSchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { folderController } from "../controllers/folder.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const folderRouter = Router();

folderRouter.use(authenticate, authenticatedRateLimiter);

folderRouter.post(
  "/folders",
  validate({ body: createFolderSchema }),
  asyncHandler((req, res) => folderController.create(req, res)),
);

folderRouter.get(
  "/folders",
  validate({ query: listFoldersQuerySchema }),
  asyncHandler((req, res) => folderController.list(req, res)),
);

folderRouter.delete(
  "/folders/:id/permanent",
  validate({ params: folderIdParamsSchema }),
  asyncHandler((req, res) => folderController.permanentDelete(req, res)),
);

folderRouter.get(
  "/folders/:id/files",
  validate({ params: folderIdParamsSchema, query: folderFilesQuerySchema }),
  asyncHandler((req, res) => folderController.files(req, res)),
);

folderRouter.get(
  "/folders/:id",
  validate({ params: folderIdParamsSchema }),
  asyncHandler((req, res) => folderController.details(req, res)),
);

folderRouter.patch(
  "/folders/:id",
  validate({ params: folderIdParamsSchema, body: renameFolderSchema }),
  asyncHandler((req, res) => folderController.rename(req, res)),
);

folderRouter.delete(
  "/folders/:id",
  validate({ params: folderIdParamsSchema }),
  asyncHandler((req, res) => folderController.remove(req, res)),
);
