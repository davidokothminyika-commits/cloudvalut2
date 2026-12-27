import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request, { type Response } from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/config/prisma";
import { rateLimitStores } from "../src/middleware/rate-limit";
import { loginAttempts } from "../src/services/security/login-attempts";

const app = createApp();
const PREFIX = "/api/v1";

function findCookie(res: Response, name: string): string | null {
  const cookies = res.headers["set-cookie"];
  const list = Array.isArray(cookies) ? cookies : cookies === undefined ? [] : [cookies];
  for (const cookie of list) {
    if (cookie.startsWith(`${name}=`)) {
      return decodeURIComponent(cookie.split(";")[0]!.slice(name.length + 1));
    }
  }
  return null;
}

class TestClient {
  readonly agent = request.agent(app);
  csrf = "";
  private readCsrf(res: Response): void {
    const token = findCookie(res, "cv_csrf");
    if (token !== null) this.csrf = token;
  }
  async init(): Promise<this> {
    const res = await this.agent.get(`${PREFIX}/auth/csrf`);
    this.readCsrf(res);
    return this;
  }
  get(urlPath: string): request.Test {
    return this.agent.get(`${PREFIX}${urlPath}`);
  }
  async post(urlPath: string, body?: unknown, headers?: Record<string, string>): Promise<Response> {
    const req = this.agent.post(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    if (headers) for (const [k, v] of Object.entries(headers)) req.set(k, v);
    if (body !== undefined) req.send(body);
    const res = await req;
    this.readCsrf(res);
    return res;
  }
}

async function resetDatabase(): Promise<void> {
  await prisma.payment.deleteMany();
  await prisma.idempotencyKey.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.plan.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.plan.createMany({
    data: [
      {
        name: "Free",
        slug: "free",
        description: "Free plan",
        storageLimitBytes: BigInt(500 * 1024 * 1024),
        monthlyPrice: "0.00",
        yearlyPrice: "0.00",
        currency: "KES",
        isActive: true,
      },
      {
        name: "Starter",
        slug: "starter",
        description: "Starter plan",
        storageLimitBytes: BigInt(2 * 1024 * 1024 * 1024),
        monthlyPrice: "300.00",
        yearlyPrice: "3000.00",
        currency: "KES",
        isActive: true,
      },
    ],
  });
}

async function registerAndLogin(email: string, username: string): Promise<TestClient> {
  const client = await new TestClient().init();
  const password = "GoodPass123";
  const register = await client.post("/auth/register", {
    fullName: "Test User",
    username,
    email,
    password,
    confirmPassword: password,
  });
  expect(register.status).toBe(201);
  const { readdir, readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const MAIL_DIR = path.resolve(process.cwd(), "var/test-mail");
  const files = await readdir(MAIL_DIR);
  const matches = files
    .filter((file) => file.endsWith(`-${email.replace(/[^a-zA-Z0-9@._-]/g, "_")}.txt`))
    .sort();
  const latest = matches.at(-1);
  if (latest === undefined) throw new Error("No verification email");
  const text = await readFile(path.join(MAIL_DIR, latest), "utf8");
  const tokenMatch = /token=([^\s]+)/.exec(text);
  if (tokenMatch === null || tokenMatch[1] === undefined) throw new Error("No verification token");
  const token = tokenMatch[1];
  expect((await client.post("/auth/verify-email", { token })).status).toBe(200);
  expect((await client.post("/auth/login", { identifier: email, password })).status).toBe(200);
  return client;
}

beforeAll(async () => {
  const { mkdir } = await import("node:fs/promises");
  const path = await import("node:path");
  await mkdir(path.resolve(process.cwd(), "var/test-mail"), { recursive: true });
});

beforeEach(async () => {
  loginAttempts.clear();
  await rateLimitStores.authStore.resetAll();
  await rateLimitStores.sensitiveStore.resetAll();
  await rateLimitStores.userStore.resetAll();
  const { rm, mkdir } = await import("node:fs/promises");
  const path = await import("node:path");
  await rm(path.resolve(process.cwd(), "var/test-mail"), { recursive: true, force: true });
  await mkdir(path.resolve(process.cwd(), "var/test-mail"), { recursive: true });
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("payments", () => {
  it("completes checkout and activates subscription", async () => {
    const client = await registerAndLogin("pay@example.com", "pay_user");
    const plans = await client.get("/plans");
    const starter = plans.body.data.find((p: { id: string; slug: string }) => p.slug === "starter");
    const checkout = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY", paymentMethod: "MOCK_CARD" },
      { "Idempotency-Key": "checkout-1" },
    );
    expect(checkout.status).toBe(201);
    const ref = checkout.body.data.transactionReference;

    const complete = await client.post(
      "/payments/mock/complete",
      { transactionReference: ref },
      { "Idempotency-Key": "complete-1" },
    );
    expect(complete.status).toBe(200);
    expect(complete.body.data.payment.status).toBe("SUCCEEDED");
    expect(complete.body.data.subscription.planSlug).toBe("starter");
    expect(complete.body.data.subscription.status).toBe("ACTIVE");

    const me = await client.get("/subscriptions/me");
    expect(me.body.data.planSlug).toBe("starter");

    const payments = await client.get("/payments");
    expect(payments.status).toBe(200);
    expect(payments.body.data.length).toBe(1);
  });

  it("returns idempotent checkout result for same key", async () => {
    const client = await registerAndLogin("idem@example.com", "idem_user");
    const plans = await client.get("/plans");
    const starter = plans.body.data.find((p: { id: string; slug: string }) => p.slug === "starter");
    const first = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "same-key" },
    );
    const second = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "same-key" },
    );
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.data.transactionReference).toBe(first.body.data.transactionReference);
  });

  it("rejects idempotency key reuse with different body", async () => {
    const client = await registerAndLogin("conflict@example.com", "conflict_user");
    const plans = await client.get("/plans");
    const starter = plans.body.data.find((p: { id: string; slug: string }) => p.slug === "starter");
    await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "conflict-key" },
    );
    const second = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "YEARLY" },
      { "Idempotency-Key": "conflict-key" },
    );
    expect(second.status).toBe(409);
  });

  it("fails and cancels a pending payment", async () => {
    const client = await registerAndLogin("fail@example.com", "fail_user");
    const plans = await client.get("/plans");
    const starter = plans.body.data.find((p: { id: string; slug: string }) => p.slug === "starter");
    const checkout = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "fail-checkout" },
    );
    const ref = checkout.body.data.transactionReference;

    const failed = await client.post("/payments/mock/fail", { transactionReference: ref });
    expect(failed.status).toBe(200);
    expect(failed.body.data.status).toBe("FAILED");

    const secondFail = await client.post("/payments/mock/fail", { transactionReference: ref });
    expect(secondFail.status).toBe(409);

    // cancel flow
    const checkout2 = await client.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "cancel-checkout" },
    );
    const ref2 = checkout2.body.data.transactionReference;
    const cancelled = await client.post("/payments/mock/cancel", { transactionReference: ref2 });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe("CANCELLED");
  });

  it("returns 404 for another user's payment", async () => {
    const a = await registerAndLogin("pa@example.com", "pa_user");
    const b = await registerAndLogin("pb@example.com", "pb_user");
    const plans = await a.get("/plans");
    const starter = plans.body.data.find((p: { id: string; slug: string }) => p.slug === "starter");
    const checkout = await a.post(
      "/subscriptions/checkout",
      { planId: starter.id, billingInterval: "MONTHLY" },
      { "Idempotency-Key": "cross-checkout" },
    );
    const paymentId = checkout.body.data.id;
    const res = await b.get(`/payments/${paymentId}`);
    expect(res.status).toBe(404);
  });
});