import {
  createShareSchema,
  listSharesQuerySchema,
  shareIdParamsSchema,
  shareTokenParamsSchema,
  verifySharePasswordSchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { shareController } from "../controllers/share.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter, sharePasswordRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const shareRouter = Router();

// Authenticated management.
shareRouter.post(
  "/",
  authenticate,
  authenticatedRateLimiter,
  validate({ body: createShareSchema }),
  asyncHandler((req, res) => shareController.create(req, res)),
);

shareRouter.get(
  "/",
  authenticate,
  authenticatedRateLimiter,
  validate({ query: listSharesQuerySchema }),
  asyncHandler((req, res) => shareController.list(req, res)),
);

shareRouter.delete(
  "/:id",
  authenticate,
  authenticatedRateLimiter,
  validate({ params: shareIdParamsSchema }),
  asyncHandler((req, res) => shareController.revoke(req, res)),
);

// Public access (no auth). Registered after management routes.
shareRouter.get(
  "/:token",
  validate({ params: shareTokenParamsSchema }),
  asyncHandler((req, res) => shareController.publicView(req, res)),
);

shareRouter.post(
  "/:token/verify",
  sharePasswordRateLimiter,
  validate({ params: shareTokenParamsSchema, body: verifySharePasswordSchema }),
  asyncHandler((req, res) => shareController.verifyPassword(req, res)),
);

shareRouter.get(
  "/:token/download",
  validate({ params: shareTokenParamsSchema }),
  asyncHandler((req, res, next) => shareController.download(req, res, next)),
);