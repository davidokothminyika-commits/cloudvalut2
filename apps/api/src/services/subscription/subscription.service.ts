import { Prisma } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

export interface SubscriptionDto {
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

export const subscriptionService = {
  async getCurrent(userId: string): Promise<SubscriptionDto> {
    const sub = await prisma.subscription.findFirst({
      where: { userId, status: "ACTIVE" },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });
    if (sub === null) {
      // Fall back to any subscription
      const anySub = await prisma.subscription.findFirst({
        where: { userId },
        include: { plan: true },
        orderBy: { createdAt: "desc" },
      });
      if (anySub === null) {
        throw AppError.notFound("No subscription found");
      }
      return toDto(anySub);
    }
    return toDto(sub);
  },

  /** Cancels a subscription ("do not renew"). Ownership failures return 404. */
  async cancel(userId: string, subscriptionId: string): Promise<SubscriptionDto> {
    const sub = await prisma.subscription.findFirst({
      where: { id: subscriptionId, userId },
      include: { plan: true },
    });
    if (sub === null) {
      throw AppError.notFound("Subscription not found");
    }
    if (sub.status !== "ACTIVE") {
      throw AppError.conflict("Only active subscriptions can be cancelled");
    }
    if (sub.cancelledAt !== null) {
      throw AppError.conflict("This subscription is already cancelled");
    }

    const updated = await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { cancelledAt: new Date() },
      include: { plan: true },
    });
    return toDto(updated);
  },

  /** Returns the caller's subscription history, newest first. */
  async history(userId: string): Promise<SubscriptionDto[]> {
    const rows = await prisma.subscription.findMany({
      where: { userId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toDto);
  },
};

type SubscriptionWithPlan = Prisma.SubscriptionGetPayload<{ include: { plan: true } }>;

function toDto(sub: SubscriptionWithPlan): SubscriptionDto {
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
