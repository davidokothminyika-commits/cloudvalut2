import type { Request, Response } from "express";
import { createHash } from "node:crypto";

import {
  type CheckoutSubscriptionInput,
  type MockPaymentActionInput,
  type PaginationQuery,
} from "@cloudvault/shared";
import type { Prisma } from "@prisma/client";

import { prisma } from "../config/prisma";
import { requireUser } from "../middleware/authenticate";
import { paymentService } from "../services/payment/payment.service";
import { AppError } from "../utils/app-error";

function requestHash(body: unknown): string {
  return createHash("sha256").update(JSON.stringify(body ?? {})).digest("hex");
}

async function idempotent(
  userId: string,
  key: string | undefined,
  hash: string,
  handler: () => Promise<{ statusCode: number; body: unknown }>,
  res: Response,
): Promise<void> {
  if (key === undefined || key.trim() === "") {
    throw AppError.badRequest("Idempotency-Key header is required");
  }

  const existing = await prisma.idempotencyKey.findUnique({ where: { key } });
  if (existing !== null) {
    if (existing.userId !== userId) {
      throw AppError.idempotencyConflict("This idempotency key belongs to another user");
    }
    if (existing.expiresAt.getTime() < Date.now()) {
      await prisma.idempotencyKey.delete({ where: { key } });
    } else {
      if (existing.requestHash !== hash) {
        throw AppError.idempotencyConflict();
      }
      res.status(existing.statusCode).json(existing.responseBody);
      return;
    }
  }

  const result = await handler();
  await prisma.idempotencyKey.create({
    data: {
      key,
      userId,
      requestHash: hash,
      responseBody: result.body as Prisma.InputJsonValue,
      statusCode: result.statusCode,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  res.status(result.statusCode).json(result.body);
}

export const paymentController = {
  async checkout(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as CheckoutSubscriptionInput;
    const key = req.header("idempotency-key") ?? undefined;
    const hash = requestHash(req.body);

    await idempotent(
      user.id,
      key,
      hash,
      async () => {
        const payment = await paymentService.checkout(user.id, input);
        return {
          statusCode: 201,
          body: { success: true, message: "Checkout created", data: payment },
        };
      },
      res,
    );
  },

  async complete(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as MockPaymentActionInput;
    const key = req.header("idempotency-key") ?? undefined;
    const hash = requestHash(req.body);

    await idempotent(
      user.id,
      key,
      hash,
      async () => {
        const result = await paymentService.complete(user.id, input.transactionReference);
        return {
          statusCode: 200,
          body: {
            success: true,
            message: "Payment completed",
            data: result,
          },
        };
      },
      res,
    );
  },

  async fail(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as MockPaymentActionInput;
    const payment = await paymentService.fail(user.id, input.transactionReference);
    res.status(200).json({ success: true, message: "Payment failed", data: payment });
  },

  async cancel(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as MockPaymentActionInput;
    const payment = await paymentService.cancel(user.id, input.transactionReference);
    res.status(200).json({ success: true, message: "Payment cancelled", data: payment });
  },

  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as PaginationQuery;
    const result = await paymentService.list(user.id, query.page, query.pageSize);
    res.status(200).json({
      success: true,
      message: "Payments",
      data: result.payments,
      meta: result.meta,
    });
  },

  async get(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const id = req.params.id!;
    const payment = await paymentService.get(user.id, id);
    res.status(200).json({ success: true, message: "Payment", data: payment });
  },
};