import { Wallet } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PAYMENT_METHOD } from "@cloudvault/shared";
import type {
  PaymentDto,
  PlanDto,
  SubscriptionDto,
} from "@cloudvault/shared";
import {
  useCancelPayment,
  useCancelSubscription,
  useCheckout,
  useCompletePayment,
  useCurrentSubscription,
  useFailPayment,
  usePaymentsList,
  usePlans,
  useSubscriptionHistory,
} from "./billing-api";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${bytes} B`;
}

function formatMoney(amount: string, currency: string): string {
  const value = Number(amount);
  if (Number.isNaN(value)) return `${amount} ${currency}`;
  return `${currency} ${value.toLocaleString()}`;
}

export function BillingPage() {
  const plans = usePlans();
  const subscription = useCurrentSubscription();
  const history = useSubscriptionHistory();
  const payments = usePaymentsList(1);
  const checkout = useCheckout();
  const complete = useCompletePayment();
  const fail = useFailPayment();
  const cancelPayment = useCancelPayment();
  const cancelSubscription = useCancelSubscription();

  const [interval, setInterval] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [pending, setPending] = useState<PaymentDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(plan: PlanDto) {
    setError(null);
    setMessage(null);
    try {
      const payment = await checkout.mutateAsync({
        planId: plan.id,
        billingInterval: interval,
        paymentMethod: PAYMENT_METHOD.MOCK_CARD,
      });
      setPending(payment);
      setMessage("Checkout created. Complete or cancel the mock payment below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
    }
  }

  async function completePending() {
    if (pending === null) return;
    setError(null);
    try {
      const result = await complete.mutateAsync(pending.transactionReference);
      setPending(null);
      setMessage(
        result.subscription !== null
          ? `Payment succeeded. ${result.subscription.planName} is now ${result.subscription.status.toLowerCase()}.`
          : "Payment succeeded.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete payment.");
    }
  }

  async function failPending() {
    if (pending === null) return;
    setError(null);
    try {
      await fail.mutateAsync(pending.transactionReference);
      setPending(null);
      setMessage("Payment marked as failed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fail payment.");
    }
  }

  async function cancelPending() {
    if (pending === null) return;
    setError(null);
    try {
      await cancelPayment.mutateAsync(pending.transactionReference);
      setPending(null);
      setMessage("Payment cancelled.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel payment.");
    }
  }

  async function cancelCurrent() {
    if (subscription.data === undefined) return;
    setError(null);
    try {
      await cancelSubscription.mutateAsync(subscription.data.id);
      setMessage("Subscription set to not renew.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel subscription.");
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl font-semibold sm:text-2xl">Billing and plans</h2>
        <p className="mt-1 break-words text-sm text-muted">
          Choose a plan, check out with the mock provider, and review payment history.
        </p>
      </div>

      {message !== null ? (
        <p role="status" className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted">
          {message}
        </p>
      ) : null}
      {error !== null ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-surface px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <section
        aria-labelledby="subscription-heading"
        className="rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h3 id="subscription-heading" className="text-base font-semibold">
          Current subscription
        </h3>
        {subscription.isPending ? (
          <p className="mt-3 text-sm text-muted">Loading subscription…</p>
        ) : null}
        {subscription.isError ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            Could not load your subscription.
          </p>
        ) : null}
        {subscription.data !== undefined ? (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">{subscription.data.planName}</p>
              <p className="text-xs text-muted">
                {subscription.data.status} · {subscription.data.billingInterval} ·{" "}
                {formatBytes(subscription.data.storageLimitBytes)} storage
              </p>
              {subscription.data.cancelledAt !== null ? (
                <p className="text-xs text-warning">
                  Cancels on {new Date(subscription.data.endDate ?? "").toLocaleDateString()}
                </p>
              ) : null}
            </div>
            {subscription.data.status === "ACTIVE" &&
            subscription.data.cancelledAt === null ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={cancelSubscription.isPending}
                onClick={() => void cancelCurrent()}
              >
                {cancelSubscription.isPending ? "Cancelling…" : "Cancel renewal"}
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="plans-heading" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 id="plans-heading" className="text-base font-semibold">
            Plans
          </h3>
          <div className="inline-flex rounded-md border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setInterval("MONTHLY")}
              className={[
                "rounded px-3 py-1 text-sm",
                interval === "MONTHLY" ? "bg-primary text-white" : "text-muted",
              ].join(" ")}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval("YEARLY")}
              className={[
                "rounded px-3 py-1 text-sm",
                interval === "YEARLY" ? "bg-primary text-white" : "text-muted",
              ].join(" ")}
            >
              Yearly
            </button>
          </div>
        </div>

        {plans.isPending ? <p className="text-sm text-muted">Loading plans…</p> : null}
        {plans.isError ? (
          <p role="alert" className="text-sm text-danger">Could not load plans.</p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {plans.data?.map((plan: PlanDto) => (
            <article
              key={plan.id}
              className="flex flex-col rounded-lg border border-border bg-surface p-4"
            >
              <h4 className="text-base font-semibold">{plan.name}</h4>
              <p className="mt-1 text-xs text-muted">{plan.description}</p>
              <p className="mt-3 text-lg font-semibold">
                {formatMoney(
                  interval === "YEARLY" ? plan.yearlyPrice : plan.monthlyPrice,
                  plan.currency,
                )}
              </p>
              <p className="text-xs text-muted">
                {interval === "YEARLY" ? "per year" : "per month"} ·{" "}
                {formatBytes(plan.storageLimitBytes)}
              </p>
              <Button
                size="sm"
                className="mt-4 w-full"
                disabled={checkout.isPending}
                onClick={() => void startCheckout(plan)}
              >
                {checkout.isPending ? "Starting…" : "Choose plan"}
              </Button>
            </article>
          ))}
        </div>
      </section>

      {pending !== null ? (
        <section
          aria-labelledby="pending-heading"
          className="rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <h3 id="pending-heading" className="text-base font-semibold">
            Pending payment
          </h3>
          <p className="mt-1 text-xs text-muted">
            {pending.transactionReference} · {pending.status} · expires{" "}
            {pending.expiresAt !== null
              ? new Date(pending.expiresAt).toLocaleString()
              : "never"}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button
              size="sm"
              disabled={complete.isPending}
              onClick={() => void completePending()}
            >
              {complete.isPending ? "Completing…" : "Complete (mock)"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={fail.isPending}
              onClick={() => void failPending()}
            >
              {fail.isPending ? "Failing…" : "Fail (mock)"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={cancelPayment.isPending}
              onClick={() => void cancelPending()}
            >
              {cancelPayment.isPending ? "Cancelling…" : "Cancel (mock)"}
            </Button>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="payments-heading" className="space-y-3">
        <h3 id="payments-heading" className="text-base font-semibold">
          Payment history
        </h3>
        {payments.isPending ? <p className="text-sm text-muted">Loading payments…</p> : null}
        {payments.isError ? (
          <p role="alert" className="text-sm text-danger">Could not load payments.</p>
        ) : null}
        {payments.data?.data.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No payments yet"
            description="Your payment attempts will appear here."
          />
        ) : null}
        {payments.data !== undefined && payments.data.data.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-surface-muted text-left text-xs text-muted">
                <tr>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.data.data.map((p: PaymentDto) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2 font-mono text-xs">{p.transactionReference}</td>
                    <td className="px-3 py-2">{formatMoney(p.amount, p.currency)}</td>
                    <td className="px-3 py-2">{p.status}</td>
                    <td className="px-3 py-2">{new Date(p.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {history.data !== undefined && history.data.length > 0 ? (
        <section aria-labelledby="history-heading" className="space-y-3">
          <h3 id="history-heading" className="text-base font-semibold">
            Subscription history
          </h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-surface-muted text-left text-xs text-muted">
                <tr>
                  <th className="px-3 py-2">Plan</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Interval</th>
                  <th className="px-3 py-2">Start</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.data.map((s: SubscriptionDto) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2">{s.planName}</td>
                    <td className="px-3 py-2">{s.status}</td>
                    <td className="px-3 py-2">{s.billingInterval}</td>
                    <td className="px-3 py-2">{new Date(s.startDate).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

    </div>
  );
}
