import { favoriteFileParamsSchema, listFavoritesQuerySchema } from "@cloudvault/shared";
import { Router } from "express";

import { favoriteController } from "../controllers/favorite.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const favoriteRouter = Router();

favoriteRouter.use(authenticate, authenticatedRateLimiter);

favoriteRouter.get(
  "/favorites",
  validate({ query: listFavoritesQuerySchema }),
  asyncHandler((req, res) => favoriteController.list(req, res)),
);

favoriteRouter.post(
  "/favorites/:fileId",
  validate({ params: favoriteFileParamsSchema }),
  asyncHandler((req, res) => favoriteController.add(req, res)),
);

favoriteRouter.delete(
  "/favorites/:fileId",
  validate({ params: favoriteFileParamsSchema }),
  asyncHandler((req, res) => favoriteController.remove(req, res)),
);
