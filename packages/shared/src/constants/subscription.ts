/** All prices are stored and displayed in Kenyan Shillings (PRD §9). */
export const CURRENCY = "KES" as const;

/**
 * PRD §9.1 Free plan default (500 MB). Used only as an interim fallback until
 * the plan seed (Phase 5) exists in the Plan table; the database plan is
 * authoritative whenever it is present.
 */
export const DEFAULT_FREE_STORAGE_LIMIT_BYTES = 500 * 1024 * 1024;

export const PLAN_SLUG = {
  FREE: "free",
  STARTER: "starter",
  PROFESSIONAL: "professional",
  BUSINESS: "business",
} as const;

export type PlanSlug = (typeof PLAN_SLUG)[keyof typeof PLAN_SLUG];

export const BILLING_INTERVAL = {
  MONTHLY: "MONTHLY",
  YEARLY: "YEARLY",
} as const;

export type BillingInterval = (typeof BILLING_INTERVAL)[keyof typeof BILLING_INTERVAL];

export const SUBSCRIPTION_STATUS = {
  ACTIVE: "ACTIVE",
  PENDING: "PENDING",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
  SUSPENDED: "SUSPENDED",
} as const;

export type SubscriptionStatus =
  (typeof SUBSCRIPTION_STATUS)[keyof typeof SUBSCRIPTION_STATUS];

export const PAYMENT_STATUS = {
  PENDING: "PENDING",
  SUCCEEDED: "SUCCEEDED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_PROVIDER = {
  MOCK: "MOCK",
} as const;

export type PaymentProvider = (typeof PAYMENT_PROVIDER)[keyof typeof PAYMENT_PROVIDER];

export const PAYMENT_METHOD = {
  MOCK_CARD: "MOCK_CARD",
  MOCK_MPESA: "MOCK_MPESA",
} as const;

export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];
