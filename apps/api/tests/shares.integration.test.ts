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
  async delete(urlPath: string): Promise<Response> {
    const req = this.agent.delete(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    const res = await req;
    this.readCsrf(res);
    return res;
  }
  async patch(urlPath: string, body?: unknown): Promise<Response> {
    const req = this.agent.patch(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    if (body !== undefined) req.send(body);
    const res = await req;
    this.readCsrf(res);
    return res;
  }
}

async function resetDatabase(): Promise<void> {
  await prisma.shareAccessLog.deleteMany();
  await prisma.shareLink.deleteMany();
  await prisma.idempotencyKey.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.file.deleteMany();
  await prisma.folder.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.plan.deleteMany();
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

async function uploadFile(client: TestClient, name: string): Promise<string> {
  const { writeFile, mkdtemp } = await import("node:fs/promises");
  const path = await import("node:path");
  const os = await import("node:os");
  const dir = await mkdtemp(path.join(os.tmpdir(), "cv-"));
  const filePath = path.join(dir, name);
  await writeFile(filePath, "hello world");
  const res = await client.agent
    .post(`${PREFIX}/files`)
    .set("X-CSRF-Token", client.csrf)
    .attach("files", filePath);
  expect(res.status).toBe(201);
  return res.body.data[0].id as string;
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
  await rateLimitStores.sharePasswordStore.resetAll();
  const { rm, mkdir } = await import("node:fs/promises");
  const path = await import("node:path");
  await rm(path.resolve(process.cwd(), "var/test-mail"), { recursive: true, force: true });
  await mkdir(path.resolve(process.cwd(), "var/test-mail"), { recursive: true });
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("shares", () => {
  it("creates, lists and revokes a share link", async () => {
    const client = await registerAndLogin("share@example.com", "share_user");
    const fileId = await uploadFile(client, "doc.txt");

    const created = await client.post("/shares", { fileId });
    expect(created.status).toBe(201);
    const token = created.body.data.token as string;
    expect(typeof token).toBe("string");
    const shareId = created.body.data.shareLink.id as string;

    const list = await client.get("/shares");
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);

    const revoked = await client.delete(`/shares/${shareId}`);
    expect(revoked.status).toBe(200);
    expect(revoked.body.data.isActive).toBe(false);
  });

  it("allows public view and download of a shared file", async () => {
    const client = await registerAndLogin("share2@example.com", "share2_user");
    const fileId = await uploadFile(client, "doc2.txt");

    const created = await client.post("/shares", { fileId });
    const token = created.body.data.token as string;

    const view = await request(app).get(`${PREFIX}/shares/${token}`);
    expect(view.status).toBe(200);
    expect(view.body.data.fileName).toBe("doc2.txt");
    expect(view.body.data.requiresPassword).toBe(false);

    const download = await request(app).get(`${PREFIX}/shares/${token}/download`);
    expect(download.status).toBe(200);
    expect(download.text).toBe("hello world");
  });

  it("enforces password protection", async () => {
    const client = await registerAndLogin("share3@example.com", "share3_user");
    const fileId = await uploadFile(client, "secret.txt");

    const created = await client.post("/shares", { fileId, password: "secret123" });
    const token = created.body.data.token as string;

    const view = await request(app).get(`${PREFIX}/shares/${token}`);
    expect(view.status).toBe(401);

    const verify = await client.post(`/shares/${token}/verify`, { password: "secret123" });
    expect(verify.status).toBe(200);

    // use agent cookie jar instead
    const view3 = await client.agent.get(`${PREFIX}/shares/${token}`);
    expect(view3.status).toBe(200);
  });

  it("returns 404 for another user's share management", async () => {
    const a = await registerAndLogin("sa@example.com", "sa_user");
    const b = await registerAndLogin("sb@example.com", "sb_user");
    const fileId = await uploadFile(a, "doc.txt");
    const created = await a.post("/shares", { fileId });
    const shareId = created.body.data.shareLink.id as string;
    const res = await b.delete(`/shares/${shareId}`);
    expect(res.status).toBe(404);
  });

  it("enforces download limit", async () => {
    const client = await registerAndLogin("dl@example.com", "dl_user");
    const fileId = await uploadFile(client, "doc.txt");
    const created = await client.post("/shares", { fileId, downloadLimit: 1 });
    const token = created.body.data.token as string;

    const first = await request(app).get(`${PREFIX}/shares/${token}/download`);
    expect(first.status).toBe(200);
    const second = await request(app).get(`${PREFIX}/shares/${token}/download`);
    expect(second.status).toBe(410);
  });
});

describe("notifications", () => {
  it("lists, counts, marks read and deletes", async () => {
    const client = await registerAndLogin("notif@example.com", "notif_user");
    await uploadFile(client, "n.txt");

    const list = await client.get("/notifications");
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThan(0);

    const count = await client.get("/notifications/unread-count");
    expect(count.status).toBe(200);
    expect(count.body.data.count).toBeGreaterThan(0);

    const id = list.body.data[0].id as string;
    const readRes = await client.patch(`/notifications/${id}/read`);
    expect(readRes.status).toBe(200);

    const allRead = await client.patch("/notifications/read-all");
    expect(allRead.status).toBe(200);

    const del = await client.delete(`/notifications/${id}`);
    expect(del.status).toBe(200);
  });
});