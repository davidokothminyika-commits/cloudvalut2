import type {
  CheckoutSubscriptionInput,
  PaymentDto,
  PlanDto,
  SubscriptionDto,
} from "@cloudvault/shared";
import { BILLING_INTERVAL, PAYMENT_METHOD } from "@cloudvault/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  apiGet,
  apiGetEnvelope,
  apiRequest,
} from "@/lib/api-client";

export const PLANS_KEY = ["plans"] as const;
export const SUBSCRIPTION_KEY = ["subscription"] as const;
export const PAYMENTS_KEY = ["payments"] as const;

export function usePlans() {
  return useQuery({
    queryKey: PLANS_KEY,
    queryFn: () => apiGet<PlanDto[]>("/plans"),
  });
}

export function useCurrentSubscription() {
  return useQuery({
    queryKey: [...SUBSCRIPTION_KEY, "me"],
    queryFn: () => apiGet<SubscriptionDto>("/subscriptions/me"),
  });
}

export function useSubscriptionHistory() {
  return useQuery({
    queryKey: [...SUBSCRIPTION_KEY, "history"],
    queryFn: () => apiGet<SubscriptionDto[]>("/subscriptions/history"),
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<SubscriptionDto>(`/subscriptions/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      void queryClient.invalidateQueries({ queryKey: PLANS_KEY });
    },
  });
}

export interface CheckoutResult {
  payment: PaymentDto;
  subscription: SubscriptionDto | null;
}

export function useCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CheckoutSubscriptionInput) => {
      const key = crypto.randomUUID();
      const payment = await apiRequest<PaymentDto>("/subscriptions/checkout", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": key },
      });
      return payment;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY });
    },
  });
}

export function useCompletePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (transactionReference: string) => {
      const key = crypto.randomUUID();
      const result = await apiRequest<CheckoutResult>("/payments/mock/complete", {
        method: "POST",
        body: { transactionReference },
        headers: { "Idempotency-Key": key },
      });
      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY });
    },
  });
}

export function useFailPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transactionReference: string) =>
      apiRequest<PaymentDto>("/payments/mock/fail", {
        method: "POST",
        body: { transactionReference },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY });
    },
  });
}

export function useCancelPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transactionReference: string) =>
      apiRequest<PaymentDto>("/payments/mock/cancel", {
        method: "POST",
        body: { transactionReference },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PAYMENTS_KEY });
    },
  });
}

export function usePaymentsList(page: number, pageSize = 10) {
  return useQuery({
    queryKey: [...PAYMENTS_KEY, "list", page, pageSize],
    queryFn: () =>
      apiGetEnvelope<PaymentDto[]>(
        `/payments?page=${page}&pageSize=${pageSize}`,
      ),
  });
}

export { BILLING_INTERVAL, PAYMENT_METHOD };
