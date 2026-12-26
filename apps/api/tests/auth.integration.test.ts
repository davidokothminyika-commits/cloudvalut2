import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request, { type Response } from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/config/prisma";
import { rateLimitStores } from "../src/middleware/rate-limit";
import { loginAttempts } from "../src/services/security/login-attempts";

const app = createApp();
const MAIL_DIR = path.resolve(process.cwd(), "var/test-mail");
const PREFIX = "/api/v1";

const ADMIN = {
  email: process.env.ADMIN_EMAIL ?? "admin@cloudvault.local",
  username: process.env.ADMIN_USERNAME ?? "admin",
  password: process.env.ADMIN_PASSWORD ?? "AdminVault2026!",
};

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
    if (token !== null) {
      this.csrf = token;
    }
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
    if (body !== undefined) {
      req.send(body);
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }

  async patch(urlPath: string, body: unknown): Promise<Response> {
    const res = await this.agent
      .patch(`${PREFIX}${urlPath}`)
      .set("X-CSRF-Token", this.csrf)
      .send(body);
    this.readCsrf(res);
    return res;
  }

  async delete(urlPath: string, body?: unknown): Promise<Response> {
    const req = this.agent.delete(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    if (body !== undefined) {
      req.send(body);
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }

  async postRaw(urlPath: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
    const req = this.agent.post(`${PREFIX}${urlPath}`);
    for (const [key, value] of Object.entries(headers)) {
      req.set(key, value);
    }
    return req.send(body);
  }
}

async function latestMailToken(email: string, linkPath: string): Promise<string | null> {
  const files = await readdir(MAIL_DIR);
  const matches = files
    .filter((file) => file.endsWith(`-${email.replace(/[^a-zA-Z0-9@._-]/g, "_")}.txt`))
    .sort();
  const latest = matches.at(-1);
  if (latest === undefined) {
    return null;
  }
  const text = await readFile(path.join(MAIL_DIR, latest), "utf8");
  const match = new RegExp(`${linkPath}\\?token=([^\\s]+)`).exec(text);
  return match?.[1] ?? null;
}

async function mailCountFor(email: string): Promise<number> {
  const files = await readdir(MAIL_DIR);
  return files.filter((file) => file.endsWith(`-${email.replace(/[^a-zA-Z0-9@._-]/g, "_")}.txt`))
    .length;
}

async function registerAndActivate(
  email: string,
  username: string,
  password = "GoodPass123",
): Promise<TestClient> {
  const client = await new TestClient().init();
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
  const verify = await client.post("/auth/verify-email", { token });
  expect(verify.status).toBe(200);
  return client;
}

async function login(client: TestClient, identifier: string, password: string): Promise<Response> {
  return client.post("/auth/login", { identifier, password });
}

async function resetDatabase(): Promise<void> {
  await prisma.payment.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.shareAccessLog.deleteMany();
  await prisma.shareLink.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.adminAuditLog.deleteMany();
  await prisma.idempotencyKey.deleteMany();
  await prisma.file.deleteMany();
  await prisma.folder.deleteMany();
  await prisma.emailChangeToken.deleteMany();
  await prisma.emailVerificationToken.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.create({
    data: {
      fullName: "CloudVault Administrator",
      username: ADMIN.username,
      email: ADMIN.email,
      passwordHash: await hashForTest(ADMIN.password),
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
}

let bcryptModule: typeof import("bcrypt") | undefined;

async function hashForTest(password: string): Promise<string> {
  bcryptModule ??= await import("bcrypt");
  return bcryptModule.hash(password, 4);
}

beforeAll(async () => {
  await rm(MAIL_DIR, { recursive: true, force: true });
  await mkdir(MAIL_DIR, { recursive: true });
});

beforeEach(async () => {
  loginAttempts.clear();
  await rateLimitStores.authStore.resetAll();
  await rateLimitStores.sensitiveStore.resetAll();
  await rm(MAIL_DIR, { recursive: true, force: true });
  await mkdir(MAIL_DIR, { recursive: true });
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(MAIL_DIR, { recursive: true, force: true });
});

describe("registration and email verification", () => {
  it("creates a pending account, blocks login, then activates once the token is used", async () => {
    const client = await new TestClient().init();
    const email = "Pending@Example.com";
    const password = "GoodPass123";

    const register = await client.post("/auth/register", {
      fullName: "Pending User",
      username: "Pending_User",
      email,
      password,
      confirmPassword: password,
    });
    expect(register.status).toBe(201);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: "pending@example.com" } });
    expect(stored.username).toBe("pending_user");
    expect(stored.status).toBe("PENDING_VERIFICATION");
    expect(stored.passwordHash).not.toBe(password);
    expect(stored.passwordHash.startsWith("$2")).toBe(true);

    const early = await login(client, "pending@example.com", password);
    expect(early.status).toBe(403);
    expect(early.body.code).toBe("EMAIL_NOT_VERIFIED");

    const token = await latestMailToken("pending@example.com", "/verify-email");
    expect(token).not.toBeNull();

    const verify = await client.post("/auth/verify-email", { token });
    expect(verify.status).toBe(200);

    const secondUse = await client.post("/auth/verify-email", { token });
    expect(secondUse.status).toBe(400);

    const ok = await login(client, "PENDING_USER", password);
    expect(ok.status).toBe(200);
    expect(ok.body.data.email).toBe("pending@example.com");
    expect(findCookie(ok, "cv_access")).not.toBeNull();
    expect(findCookie(ok, "cv_refresh")).not.toBeNull();
  });

  it("rejects a duplicate email or username", async () => {
    const client = await new TestClient().init();
    const body = {
      fullName: "First User",
      username: "first_user",
      email: "first@example.com",
      password: "GoodPass123",
      confirmPassword: "GoodPass123",
    };
    expect((await client.post("/auth/register", body)).status).toBe(201);

    const dupEmail = await client.post("/auth/register", { ...body, username: "second_user" });
    expect(dupEmail.status).toBe(400);
    expect(dupEmail.body.details.email).toBeDefined();

    const dupUsername = await client.post("/auth/register", { ...body, email: "second@example.com" });
    expect(dupUsername.status).toBe(400);
    expect(dupUsername.body.details.username).toBeDefined();
  });
});

describe("sessions, refresh rotation and reuse detection", () => {
  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const client = await registerAndActivate("rotate@example.com", "rotate_user");
    const loggedIn = await login(client, "rotate@example.com", "GoodPass123");
    expect(loggedIn.status).toBe(200);

    const oldRefresh = findCookie(loggedIn, "cv_refresh");
    expect(oldRefresh).not.toBeNull();
    const csrf = findCookie(loggedIn, "cv_csrf");
    expect(csrf).not.toBeNull();

    // Rotate once: the cookie in the agent is now the new token.
    const refreshed = await client.post("/auth/refresh");
    expect(refreshed.status).toBe(200);
    const newRefresh = findCookie(refreshed, "cv_refresh");
    expect(newRefresh).not.toBeNull();
    expect(newRefresh).not.toBe(oldRefresh);

    // Present the already-rotated token again from a separate client.
    const reuse = await request(app)
      .post(`${PREFIX}/auth/refresh`)
      .set("Cookie", `cv_refresh=${oldRefresh}; cv_csrf=${csrf}`)
      .set("X-CSRF-Token", csrf!);
    expect(reuse.status).toBe(401);

    // The whole family is now revoked, including the newest token.
    const afterReuse = await client.post("/auth/refresh");
    expect(afterReuse.status).toBe(401);

    const alerts = await prisma.notification.findMany({ where: { type: "SECURITY_ALERT" } });
    expect(alerts.length).toBeGreaterThanOrEqual(1);
  });

  it("logout revokes the refresh token and logout-all invalidates access tokens", async () => {
    const client = await registerAndActivate("logout@example.com", "logout_user");
    expect((await login(client, "logout@example.com", "GoodPass123")).status).toBe(200);

    expect((await client.post("/auth/logout")).status).toBe(200);
    expect((await client.post("/auth/refresh")).status).toBe(401);
    expect((await client.get("/auth/me")).status).toBe(401);

    expect((await login(client, "logout@example.com", "GoodPass123")).status).toBe(200);
    expect((await client.get("/auth/me")).status).toBe(200);
    expect((await client.post("/auth/logout-all")).status).toBe(200);
    expect((await client.get("/auth/me")).status).toBe(401);
  });

  it("password change revokes every session and clears the cookies", async () => {
    const client = await registerAndActivate("pwchange@example.com", "pwchange_user");
    expect((await login(client, "pwchange@example.com", "GoodPass123")).status).toBe(200);

    const wrong = await client.patch("/users/me/password", {
      currentPassword: "WrongPass123",
      newPassword: "NewPass1234",
      confirmPassword: "NewPass1234",
    });
    expect(wrong.status).toBe(400);

    const changed = await client.patch("/users/me/password", {
      currentPassword: "GoodPass123",
      newPassword: "NewPass1234",
      confirmPassword: "NewPass1234",
    });
    expect(changed.status).toBe(200);
    expect((await client.get("/auth/me")).status).toBe(401);

    const relogin = await login(client, "pwchange@example.com", "NewPass1234");
    expect(relogin.status).toBe(200);
  });
});

describe("password recovery", () => {
  it("returns the same response for known and unknown emails, and resets once", async () => {
    const client = await registerAndActivate("recover@example.com", "recover_user");
    expect((await login(client, "recover@example.com", "GoodPass123")).status).toBe(200);

    const anon = await new TestClient().init();
    const known = await anon.post("/auth/forgot-password", { email: "recover@example.com" });
    const unknown = await anon.post("/auth/forgot-password", { email: "missing@example.com" });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);

    const token = await latestMailToken("recover@example.com", "/reset-password");
    expect(token).not.toBeNull();

    const reset = await anon.post("/auth/reset-password", {
      token,
      password: "ResetPass456",
      confirmPassword: "ResetPass456",
    });
    expect(reset.status).toBe(200);

    const again = await anon.post("/auth/reset-password", {
      token,
      password: "AnotherPass789",
      confirmPassword: "AnotherPass789",
    });
    expect(again.status).toBe(400);

    // Existing sessions were revoked; old password no longer works.
    expect((await client.get("/auth/me")).status).toBe(401);
    expect((await login(client, "recover@example.com", "GoodPass123")).status).toBe(401);
    expect((await login(client, "recover@example.com", "ResetPass456")).status).toBe(200);
  });
});

describe("CSRF protection", () => {
  it("rejects a state-changing request without a token or with a foreign origin", async () => {
    const client = await new TestClient().init();
    const body = {
      fullName: "Csrf User",
      username: "csrf_user",
      email: "csrf@example.com",
      password: "GoodPass123",
      confirmPassword: "GoodPass123",
    };

    const noToken = await client.postRaw("/auth/register", body);
    expect(noToken.status).toBe(403);
    expect(noToken.body.code).toBe("CSRF_FAILURE");

    const badOrigin = await client.postRaw("/auth/register", body, {
      "X-CSRF-Token": client.csrf,
      Origin: "http://evil.example",
    });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.code).toBe("CSRF_FAILURE");
  });
});

describe("role-based access control", () => {
  it("returns 403 for a USER on admin routes and 200 for an ADMIN", async () => {
    const anonymous = await new TestClient().init();
    expect((await anonymous.get("/admin/ping")).status).toBe(401);

    const user = await registerAndActivate("rbac@example.com", "rbac_user");
    expect((await login(user, "rbac@example.com", "GoodPass123")).status).toBe(200);
    const forbidden = await user.get("/admin/ping");
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe("FORBIDDEN");

    const admin = await new TestClient().init();
    expect((await login(admin, ADMIN.email, ADMIN.password)).status).toBe(200);
    const allowed = await admin.get("/admin/ping");
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.ok).toBe(true);
  });

  it("blocks a suspended account even with a valid access token", async () => {
    const client = await registerAndActivate("suspend@example.com", "suspend_user");
    expect((await login(client, "suspend@example.com", "GoodPass123")).status).toBe(200);
    await prisma.user.update({
      where: { email: "suspend@example.com" },
      data: { status: "SUSPENDED" },
    });
    const blocked = await client.get("/auth/me");
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("ACCOUNT_INACTIVE");
  });
});

describe("login brute-force budget", () => {
  it("returns 429 on the sixth failed attempt", async () => {
    const client = await registerAndActivate("brute@example.com", "brute_user");
    expect((await login(client, "brute@example.com", "GoodPass123")).status).toBe(200);

    const attacker = await new TestClient().init();
    for (let i = 0; i < 5; i += 1) {
      const attempt = await login(attacker, "brute@example.com", "WrongPass123");
      expect(attempt.status).toBe(401);
    }
    const sixth = await login(attacker, "brute@example.com", "GoodPass123");
    expect(sixth.status).toBe(429);
    expect(sixth.body.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("rate-limits repeated forgot-password requests", async () => {
    const client = await new TestClient().init();
    for (let i = 0; i < 10; i += 1) {
      const res = await client.post("/auth/forgot-password", { email: `user${i}@example.com` });
      expect(res.status).toBe(200);
    }
    const blocked = await client.post("/auth/forgot-password", { email: "extra@example.com" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe("TOO_MANY_ATTEMPTS");
  });
});

describe("profile and sessions", () => {
  it("updates the profile, limits username changes and hides other users' sessions", async () => {
    const first = await registerAndActivate("profile@example.com", "profile_user");
    expect((await login(first, "profile@example.com", "GoodPass123")).status).toBe(200);

    const updated = await first.patch("/users/me", {
      fullName: "New Name",
      bio: "About me",
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.fullName).toBe("New Name");
    expect(updated.body.data.bio).toBe("About me");

    const renamed = await first.patch("/users/me", { username: "renamed_user" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.username).toBe("renamed_user");

    const cooled = await first.patch("/users/me", { username: "renamed_again" });
    expect(cooled.status).toBe(400);

    const sessions = await first.get("/users/me/sessions");
    expect(sessions.status).toBe(200);
    expect(sessions.body.data).toHaveLength(1);
    expect(sessions.body.data[0].current).toBe(true);
    const sessionId = sessions.body.data[0].id as string;

    const second = await registerAndActivate("other@example.com", "other_user");
    expect((await login(second, "other@example.com", "GoodPass123")).status).toBe(200);
    const foreign = await second.delete(`/users/me/sessions/${sessionId}`);
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe("NOT_FOUND");

    const revoked = await first.delete(`/users/me/sessions/${sessionId}`);
    expect(revoked.status).toBe(200);
    expect((await first.get("/auth/me")).status).toBe(401);
  });
});

describe("account email change", () => {
  it("sends a token to the new address, notifies the old one, and applies once", async () => {
    const client = await registerAndActivate("old@example.com", "email_user");
    expect((await login(client, "old@example.com", "GoodPass123")).status).toBe(200);

    const before = await mailCountFor("old@example.com");
    const requested = await client.patch("/users/me/email", { newEmail: "New@Example.com" });
    expect(requested.status).toBe(200);

    expect(await mailCountFor("new@example.com")).toBe(1);
    expect(await mailCountFor("old@example.com")).toBe(before + 1);

    const stillOld = await prisma.user.findUniqueOrThrow({ where: { email: "old@example.com" } });
    expect(stillOld.email).toBe("old@example.com");

    const token = await latestMailToken("new@example.com", "/confirm-email-change");
    expect(token).not.toBeNull();

    const other = await registerAndActivate("intruder@example.com", "intruder_user");
    expect((await login(other, "intruder@example.com", "GoodPass123")).status).toBe(200);
    const stolen = await other.post("/users/me/email/verify", { token });
    expect(stolen.status).toBe(400);

    const confirmed = await client.post("/users/me/email/verify", { token });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.email).toBe("new@example.com");

    // authVersion was incremented, so the old access token is stale.
    expect((await client.get("/auth/me")).status).toBe(401);

    expect((await login(client, "old@example.com", "GoodPass123")).status).toBe(401);
    expect((await login(client, "new@example.com", "GoodPass123")).status).toBe(200);

    const again = await client.post("/users/me/email/verify", { token });
    expect(again.status).toBe(400);
  });

  it("rejects an email already used by another account", async () => {
    await registerAndActivate("taken@example.com", "taken_user");
    const client = await registerAndActivate("seeker@example.com", "seeker_user");
    expect((await login(client, "seeker@example.com", "GoodPass123")).status).toBe(200);

    const res = await client.patch("/users/me/email", { newEmail: "taken@example.com" });
    expect(res.status).toBe(400);
    expect(res.body.details.newEmail).toBeDefined();
  });
});

describe("account deletion", () => {
  it("requires the password and username, then deletes data and anonymises payments", async () => {
    const client = await registerAndActivate("delete@example.com", "delete_user");
    expect((await login(client, "delete@example.com", "GoodPass123")).status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "delete@example.com" } });

    const folder = await prisma.folder.create({
      data: { userId: user.id, name: "Docs", depth: 0 },
    });
    await prisma.file.create({
      data: {
        userId: user.id,
        folderId: folder.id,
        originalName: "note.txt",
        storageName: "stored-note",
        storageKey: "files/stored-note",
        mimeType: "text/plain",
        extension: "txt",
        size: 12n,
        checksum: "a".repeat(64),
      },
    });
    await prisma.shareLink.create({
      data: { userId: user.id, fileId: (await prisma.file.findFirstOrThrow()).id, tokenHash: "b".repeat(64) },
    });
    await prisma.payment.create({
      data: {
        userId: user.id,
        transactionReference: "MOCK-DELETE-1",
        amount: "100.00",
        paymentMethod: "MOCK_CARD",
      },
    });

    const wrongPassword = await client.delete("/users/me", {
      password: "WrongPass123",
      confirmUsername: "delete_user",
    });
    expect(wrongPassword.status).toBe(400);

    const wrongName = await client.delete("/users/me", {
      password: "GoodPass123",
      confirmUsername: "wrong_name",
    });
    expect(wrongName.status).toBe(400);

    const deleted = await client.delete("/users/me", {
      password: "GoodPass123",
      confirmUsername: "delete_user",
    });
    expect(deleted.status).toBe(200);

    expect((await client.get("/auth/me")).status).toBe(401);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.status).toBe("DELETED");
    expect(stored.deletedAt).not.toBeNull();

    const files = await prisma.file.findMany({ where: { userId: user.id } });
    expect(files.every((file) => file.status === "TRASHED" && file.deletedAt !== null)).toBe(true);

    const folders = await prisma.folder.findMany({ where: { userId: user.id } });
    expect(folders.every((folder) => folder.deletedAt !== null)).toBe(true);

    const links = await prisma.shareLink.findMany({ where: { userId: user.id } });
    expect(links.every((link) => link.isActive === false)).toBe(true);

    const liveTokens = await prisma.refreshToken.count({
      where: { userId: user.id, revokedAt: null },
    });
    expect(liveTokens).toBe(0);

    const payment = await prisma.payment.findFirstOrThrow({
      where: { transactionReference: "MOCK-DELETE-1" },
    });
    expect(payment.userId).not.toBe(user.id);

    const relogin = await login(client, "delete@example.com", "GoodPass123");
    expect(relogin.status).not.toBe(200);
  });
});
