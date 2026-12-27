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
  async post(urlPath: string, body?: unknown): Promise<Response> {
    const req = this.agent.post(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    if (body !== undefined) req.send(body);
    const res = await req;
    this.readCsrf(res);
    return res;
  }
}

async function resetDatabase(): Promise<void> {
  await prisma.payment.deleteMany();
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

async function registerAndLogin(email: string, username: string): Promise<{ client: TestClient; userId: string }> {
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
  const token = await latestMailToken(email, "/verify-email");
  expect(token).not.toBeNull();
  expect((await client.post("/auth/verify-email", { token })).status).toBe(200);
  expect((await client.post("/auth/login", { identifier: email, password })).status).toBe(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { client, userId: user.id };
}

async function latestMailToken(email: string, _linkPath: string): Promise<string | null> {
  const { readdir, readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const API_ROOT = process.cwd();
  const MAIL_DIR = path.resolve(API_ROOT, "var/test-mail");
  const files = await readdir(MAIL_DIR);
  const matches = files
    .filter((file) => file.endsWith(`-${email.replace(/[^a-zA-Z0-9@._-]/g, "_")}.txt`))
    .sort();
  const latest = matches.at(-1);
  if (latest === undefined) return null;
  const text = await readFile(path.join(MAIL_DIR, latest), "utf8");
  const match = /token=([^\s]+)/.exec(text);
  return match?.[1] ?? null;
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

describe("plans", () => {
  it("lists active plans", async () => {
    const c = await new TestClient().init();
    const res = await c.get("/plans");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(2);
  });

  it("returns plan details and 404 for unknown", async () => {
    const client = await new TestClient().init();
    const list = await client.get("/plans");
    const id = list.body.data[0].id;
    const detail = await client.get(`/plans/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.id).toBe(id);
    const missing = await client.get("/plans/00000000-0000-0000-0000-000000000000");
    expect(missing.status).toBe(404);
  });
});

describe("subscriptions", () => {
  it("requires authentication", async () => {
    const client = await new TestClient().init();
    const res = await client.get("/subscriptions/me");
    expect(res.status).toBe(401);
  });

  it("returns current subscription and history", async () => {
    const { client } = await registerAndLogin("sub@example.com", "sub_user");
    const me = await client.get("/subscriptions/me");
    expect(me.status).toBe(200);
    expect(me.body.data.planSlug).toBe("free");
    const history = await client.get("/subscriptions/history");
    expect(history.status).toBe(200);
    expect(Array.isArray(history.body.data)).toBe(true);
    expect(history.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("cancels an active subscription and sets cancelledAt", async () => {
    const { client } = await registerAndLogin("cancel@example.com", "cancel_user");
    const me = await client.get("/subscriptions/me");
    const id = me.body.data.id;
    const cancel = await client.post(`/subscriptions/${id}/cancel`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.cancelledAt).not.toBeNull();
    expect(cancel.body.data.status).toBe("ACTIVE");
  });

  it("returns 404 when cancelling another user's subscription", async () => {
    const a = await registerAndLogin("a@example.com", "a_user");
    const b = await registerAndLogin("b@example.com", "b_user");
    const meA = await a.client.get("/subscriptions/me");
    const idA = meA.body.data.id;
    const res = await b.client.post(`/subscriptions/${idA}/cancel`);
    expect(res.status).toBe(404);
  });

  it("rejects cancelling an already cancelled subscription", async () => {
    const { client } = await registerAndLogin("dup@example.com", "dup_user");
    const me = await client.get("/subscriptions/me");
    const id = me.body.data.id;
    await client.post(`/subscriptions/${id}/cancel`);
    const second = await client.post(`/subscriptions/${id}/cancel`);
    expect(second.status).toBe(409);
  });
});