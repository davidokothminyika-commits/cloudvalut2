import { z } from "zod";

import { BILLING_INTERVAL, PAYMENT_METHOD } from "../constants/subscription.js";

/** Body for POST /subscriptions/checkout (PRD §10). */
export const checkoutSubscriptionSchema = z
  .object({
    planId: z.string().uuid("planId must be a UUID"),
    billingInterval: z.enum([BILLING_INTERVAL.MONTHLY, BILLING_INTERVAL.YEARLY]),
    paymentMethod: z
      .enum([PAYMENT_METHOD.MOCK_CARD, PAYMENT_METHOD.MOCK_MPESA])
      .default(PAYMENT_METHOD.MOCK_CARD),
  })
  .strict();

export type CheckoutSubscriptionInput = z.infer<typeof checkoutSubscriptionSchema>;

/** Body for the mock payment action endpoints. */
export const mockPaymentActionSchema = z
  .object({
    transactionReference: z.string().min(1).max(128),
  })
  .strict();

export type MockPaymentActionInput = z.infer<typeof mockPaymentActionSchema>;

export const paymentIdParamsSchema = z.object({
  id: z.string().uuid("Invalid payment id"),
});

export type PaymentIdParams = z.infer<typeof paymentIdParamsSchema>;