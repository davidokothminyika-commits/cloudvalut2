/** Plan, subscription and payment DTOs shared between API and web (PRD §9, §10). */

export interface PlanDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  storageLimitBytes: number;
  monthlyPrice: string;
  yearlyPrice: string;
  currency: string;
  isActive: boolean;
}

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
