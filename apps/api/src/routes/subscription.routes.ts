import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { subscriptionController } from "../controllers/subscription.controller";
import { asyncHandler } from "../utils/async-handler";

export const subscriptionRoutes = Router();

subscriptionRoutes.get(
  "/me",
  authenticate,
  asyncHandler((req, res) => subscriptionController.me(req, res)),
);
subscriptionRoutes.get(
  "/history",
  authenticate,
  asyncHandler((req, res) => subscriptionController.history(req, res)),
);
subscriptionRoutes.post(
  "/:id/cancel",
  authenticate,
  asyncHandler((req, res) => subscriptionController.cancel(req, res)),
);
