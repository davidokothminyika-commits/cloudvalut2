import {
  checkoutSubscriptionSchema,
  mockPaymentActionSchema,
  paymentIdParamsSchema,
  paginationQuerySchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { paymentController } from "../controllers/payment.controller";
import { authenticate } from "../middleware/authenticate";
import { authenticatedRateLimiter } from "../middleware/rate-limit";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const paymentRoutes = Router();

paymentRoutes.use(authenticate, authenticatedRateLimiter);

paymentRoutes.post(
  "/subscriptions/checkout",
  validate({ body: checkoutSubscriptionSchema }),
  asyncHandler((req, res) => paymentController.checkout(req, res)),
);

paymentRoutes.post(
  "/payments/mock/complete",
  validate({ body: mockPaymentActionSchema }),
  asyncHandler((req, res) => paymentController.complete(req, res)),
);

paymentRoutes.post(
  "/payments/mock/fail",
  validate({ body: mockPaymentActionSchema }),
  asyncHandler((req, res) => paymentController.fail(req, res)),
);

paymentRoutes.post(
  "/payments/mock/cancel",
  validate({ body: mockPaymentActionSchema }),
  asyncHandler((req, res) => paymentController.cancel(req, res)),
);

paymentRoutes.get(
  "/payments",
  validate({ query: paginationQuerySchema }),
  asyncHandler((req, res) => paymentController.list(req, res)),
);

paymentRoutes.get(
  "/payments/:id",
  validate({ params: paymentIdParamsSchema }),
  asyncHandler((req, res) => paymentController.get(req, res)),
);