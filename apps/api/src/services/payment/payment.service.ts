import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { fileRepository } from "../../repositories/file.repository";
import { notificationService } from "../notification/notification.service";
import { activityLogService } from "../activity/activity-log.service";

export interface PaymentDto {
  id: string;
  transactionReference: string;
  amount: string;
  currency: string;
  status: string;
  paymentMethod: string;
  provider: string;
  expiresAt: string | null;
  createdAt: string;
  planId: string | null;
  billingInterval: string | null;
  subscriptionId: string | null;
}

export interface PaymentSubscriptionDto {
  id: string;
  planId: string;
  planSlug: string;
  planName: string;
  status: string;
  billingInterval: string;
  startDate: string;
  endDate: string | null;
  cancelledAt: string | null;
  storageLimitBytes: number;
}

export interface CheckoutInput {
  planId: string;
  billingInterval: "MONTHLY" | "YEARLY";
  paymentMethod: "MOCK_CARD" | "MOCK_MPESA";
}

export interface PaymentResult {
  payment: PaymentDto;
  subscription: PaymentSubscriptionDto | null;
}

function addInterval(date: Date, interval: "MONTHLY" | "YEARLY"): Date {
  const result = new Date(date);
  if (interval === "YEARLY") {
    result.setFullYear(result.getFullYear() + 1);
  } else {
    result.setMonth(result.getMonth() + 1);
  }
  return result;
}

function toPaymentDto(
  payment: Prisma.PaymentGetPayload<Record<string, never>>,
  planId: string | null,
  billingInterval: string | null,
): PaymentDto {
  const metadata = payment.metadata as { planId?: string; billingInterval?: string } | null;
  return {
    id: payment.id,
    transactionReference: payment.transactionReference,
    amount: payment.amount.toString(),
    currency: payment.currency,
    status: payment.status,
    paymentMethod: payment.paymentMethod,
    provider: payment.provider,
    expiresAt: payment.expiresAt ? payment.expiresAt.toISOString() : null,
    createdAt: payment.createdAt.toISOString(),
    planId: planId ?? metadata?.planId ?? null,
    billingInterval: billingInterval ?? metadata?.billingInterval ?? null,
    subscriptionId: payment.subscriptionId,
  };
}

function toSubscriptionDto(
  sub: Prisma.SubscriptionGetPayload<{ include: { plan: true } }>,
): PaymentSubscriptionDto {
  return {
    id: sub.id,
    planId: sub.planId,
    planSlug: sub.plan.slug,
    planName: sub.plan.name,
    status: sub.status,
    billingInterval: sub.billingInterval,
    startDate: sub.startDate.toISOString(),
    endDate: sub.endDate ? sub.endDate.toISOString() : null,
    cancelledAt: sub.cancelledAt ? sub.cancelledAt.toISOString() : null,
    storageLimitBytes: Number(sub.plan.storageLimitBytes),
  };
}

export const paymentService = {
  async checkout(userId: string, input: CheckoutInput): Promise<PaymentDto> {
    const plan = await prisma.plan.findUnique({ where: { id: input.planId } });
    if (plan === null || !plan.isActive) {
      throw AppError.notFound("Plan not found");
    }

    const amount =
      input.billingInterval === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice;

    const payment = await prisma.payment.create({
      data: {
        userId,
        transactionReference: `mock_${randomUUID()}`,
        amount,
        currency: plan.currency,
        provider: "MOCK",
        status: "PENDING",
        paymentMethod: input.paymentMethod,
        metadata: { planId: plan.id, billingInterval: input.billingInterval },
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    return toPaymentDto(payment, plan.id, input.billingInterval);
  },

  async complete(userId: string, transactionReference: string): Promise<PaymentResult> {
    const payment = await prisma.payment.findUnique({
      where: { transactionReference },
    });
    if (payment === null || payment.userId !== userId) {
      throw AppError.notFound("Payment not found");
    }

    if (payment.status === "SUCCEEDED") {
      const subscription =
        payment.subscriptionId !== null
          ? await prisma.subscription.findUnique({
              where: { id: payment.subscriptionId },
              include: { plan: true },
            })
          : null;
      const meta = payment.metadata as { planId?: string; billingInterval?: string } | null;
      return {
        payment: toPaymentDto(payment, meta?.planId ?? null, meta?.billingInterval ?? null),
        subscription: subscription !== null ? toSubscriptionDto(subscription) : null,
      };
    }

    if (payment.status !== "PENDING") {
      throw AppError.conflict("This payment is not pending");
    }

    if (payment.expiresAt !== null && payment.expiresAt.getTime() < Date.now()) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "EXPIRED" },
      });
      throw AppError.paymentExpired();
    }

    const meta = payment.metadata as { planId: string; billingInterval: "MONTHLY" | "YEARLY" };
    const plan = await prisma.plan.findUnique({ where: { id: meta.planId } });
    if (plan === null || !plan.isActive) {
      throw AppError.notFound("Plan not found");
    }

    const billingInterval = meta.billingInterval;

    let subscriptionDto: PaymentSubscriptionDto | null = null;

    await prisma.$transaction(async (tx) => {
      const locked = await fileRepository.lockUserForUpdate(tx, userId);
      if (locked === null) {
        throw AppError.unauthenticated("Your session expired. Log in again.");
      }

      const current = await tx.subscription.findFirst({
        where: { userId, status: "ACTIVE" },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      });

      const now = new Date();
      const isUpgrade =
        current === null || Number(plan.storageLimitBytes) >= Number(current.plan.storageLimitBytes);

      let newSubscription;
      if (isUpgrade) {
        if (current !== null) {
          await tx.subscription.update({
            where: { id: current.id },
            data: { status: "CANCELLED", cancelledAt: now, endDate: now },
          });
        }
        const endDate = addInterval(now, billingInterval);
        newSubscription = await tx.subscription.create({
          data: {
            userId,
            planId: plan.id,
            status: "ACTIVE",
            billingInterval,
            startDate: now,
            endDate,
          },
        });
      } else {
        const start = current !== null ? current.endDate : now;
        const endDate = addInterval(start, billingInterval);
        newSubscription = await tx.subscription.create({
          data: {
            userId,
            planId: plan.id,
            status: "PENDING",
            billingInterval,
            startDate: start,
            endDate,
          },
        });
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "SUCCEEDED", subscriptionId: newSubscription.id },
      });

      try {
        await tx.notification.create({
          data: {
            userId,
            type: "SUBSCRIPTION_ACTIVATED",
            title: "Subscription activated",
            message: `Your ${plan.name} plan is now active.`,
          },
        });
      } catch {
        // Best effort; do not fail activation.
      }

      subscriptionDto = toSubscriptionDto(
        await tx.subscription.findUniqueOrThrow({
          where: { id: newSubscription.id },
          include: { plan: true },
        }),
      );
    });

    const updatedPayment = await prisma.payment.findUniqueOrThrow({
      where: { id: payment.id },
    });

    return {
      payment: toPaymentDto(updatedPayment, meta.planId, billingInterval),
      subscription: subscriptionDto,
    };
  },

  async fail(userId: string, transactionReference: string): Promise<PaymentDto> {
    const payment = await prisma.payment.findUnique({ where: { transactionReference } });
    if (payment === null || payment.userId !== userId) {
      throw AppError.notFound("Payment not found");
    }
    if (payment.status === "EXPIRED" || (payment.expiresAt !== null && payment.expiresAt.getTime() < Date.now())) {
      if (payment.status === "PENDING") {
        await prisma.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } });
      }
      throw AppError.paymentExpired();
    }
    if (payment.status !== "PENDING") {
      throw AppError.conflict("This payment is not pending");
    }
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED" },
    });
    const meta = payment.metadata as { planId?: string; billingInterval?: string } | null;
    return toPaymentDto(updated, meta?.planId ?? null, meta?.billingInterval ?? null);
  },

  async cancel(userId: string, transactionReference: string): Promise<PaymentDto> {
    const payment = await prisma.payment.findUnique({ where: { transactionReference } });
    if (payment === null || payment.userId !== userId) {
      throw AppError.notFound("Payment not found");
    }
    if (payment.status === "EXPIRED" || (payment.expiresAt !== null && payment.expiresAt.getTime() < Date.now())) {
      if (payment.status === "PENDING") {
        await prisma.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } });
      }
      throw AppError.paymentExpired();
    }
    if (payment.status !== "PENDING") {
      throw AppError.conflict("This payment is not pending");
    }
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "CANCELLED" },
    });
    const meta = payment.metadata as { planId?: string; billingInterval?: string } | null;
    return toPaymentDto(updated, meta?.planId ?? null, meta?.billingInterval ?? null);
  },

  async list(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ payments: PaymentDto[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }> {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
      }),
      prisma.payment.count({ where: { userId } }),
    ]);
    return {
      payments: items.map((p) => {
        const meta = p.metadata as { planId?: string; billingInterval?: string } | null;
        return toPaymentDto(p, meta?.planId ?? null, meta?.billingInterval ?? null);
      }),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    };
  },

  async get(userId: string, id: string): Promise<PaymentDto> {
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (payment === null || payment.userId !== userId) {
      throw AppError.notFound("Payment not found");
    }
    const meta = payment.metadata as { planId?: string; billingInterval?: string } | null;
    return toPaymentDto(payment, meta?.planId ?? null, meta?.billingInterval ?? null);
  },
};