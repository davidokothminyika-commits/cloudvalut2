import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request, { type Response } from "supertest";

import { createApp } from "../src/app";
import { prisma } from "../src/config/prisma";
import { rateLimitStores } from "../src/middleware/rate-limit";
import { loginAttempts } from "../src/services/security/login-attempts";
import { storageService } from "../src/services/storage";

const app = createApp();
const PREFIX = "/api/v1";
const API_ROOT = process.cwd();
const MAIL_DIR = path.resolve(API_ROOT, "var/test-mail");
const UPLOAD_DIR = path.resolve(API_ROOT, "var/test-uploads");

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

  async delete(urlPath: string): Promise<Response> {
    const res = await this.agent
      .delete(`${PREFIX}${urlPath}`)
      .set("X-CSRF-Token", this.csrf);
    this.readCsrf(res);
    return res;
  }

  async uploadFiles(
    files: Array<{ buffer: Buffer; filename: string; contentType?: string; field?: string }>,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const req = this.agent
      .post(`${PREFIX}/files`)
      .set("X-CSRF-Token", this.csrf);
    for (const [key, value] of Object.entries(headers)) {
      req.set(key, value);
    }
    for (const file of files) {
      req.attach(file.field ?? "files", file.buffer, {
        filename: file.filename,
        contentType: file.contentType ?? "application/octet-stream",
      });
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }

  async uploadAvatar(file: {
    buffer: Buffer;
    filename: string;
    contentType?: string;
  }): Promise<Response> {
    const res = await this.agent
      .post(`${PREFIX}/users/me/avatar`)
      .set("X-CSRF-Token", this.csrf)
      .attach("avatar", file.buffer, {
        filename: file.filename,
        contentType: file.contentType ?? "application/octet-stream",
      });
    this.readCsrf(res);
    return res;
  }
}

const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG_HEAD = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_HEAD = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");
const GIF_HEAD = Buffer.from("GIF89a", "latin1");

function png(extra = "png-data"): Buffer {
  return Buffer.concat([PNG_HEAD, Buffer.from(extra)]);
}

function jpg(): Buffer {
  return Buffer.concat([JPG_HEAD, Buffer.from("jpeg-data")]);
}

function pdf(text = "pdf-data"): Buffer {
  return Buffer.from(`%PDF-1.4\n${text}\n%%EOF`);
}

function txt(text: string): Buffer {
  return Buffer.from(text, "utf8");
}

function svg(): Buffer {
  return Buffer.from(
    '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    "utf8",
  );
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

let bcryptModule: typeof import("bcrypt") | undefined;

async function hashForTest(password: string): Promise<string> {
  bcryptModule ??= await import("bcrypt");
  return bcryptModule.hash(password, 4);
}

async function registerAndLogin(
  email: string,
  username: string,
  password = "GoodPass123",
): Promise<{ client: TestClient; userId: string }> {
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
  expect((await client.post("/auth/verify-email", { token })).status).toBe(200);
  expect((await client.post("/auth/login", { identifier: email, password })).status).toBe(200);

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { client, userId: user.id };
}

async function resetDatabase(): Promise<void> {
  await prisma.payment.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.plan.deleteMany();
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

async function resetStorage(): Promise<void> {
  await rm(UPLOAD_DIR, { recursive: true, force: true });
  await mkdir(UPLOAD_DIR, { recursive: true });
}

async function storageObjectCount(): Promise<number> {
  const entries = await readdir(UPLOAD_DIR, { withFileTypes: true }).catch(() => []);
  let count = 0;
  for (const entry of entries) {
    if (entry.isDirectory() && entry.name !== ".tmp") {
      count += await storageObjectCountIn(path.join(UPLOAD_DIR, entry.name));
    }
  }
  return count;
}

async function storageObjectCountIn(directory: string): Promise<number> {
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
  let count = 0;
  for (const entry of entries) {
    if (entry.isDirectory()) {
      count += await storageObjectCountIn(path.join(directory, entry.name));
    } else if (!entry.name.includes(".part-")) {
      count += 1;
    }
  }
  return count;
}

async function createFreePlan(storageLimitBytes: number): Promise<void> {
  await prisma.plan.create({
    data: {
      name: "Free",
      slug: "free",
      description: "Free plan",
      storageLimitBytes: BigInt(storageLimitBytes),
      monthlyPrice: "0.00",
      yearlyPrice: "0.00",
      currency: "KES",
      isActive: true,
    },
  });
}

beforeAll(async () => {
  await mkdir(MAIL_DIR, { recursive: true });
});

beforeEach(async () => {
  loginAttempts.clear();
  await rateLimitStores.authStore.resetAll();
  await rateLimitStores.sensitiveStore.resetAll();
  await rateLimitStores.userStore.resetAll();
  await rm(MAIL_DIR, { recursive: true, force: true });
  await mkdir(MAIL_DIR, { recursive: true });
  await resetStorage();
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(MAIL_DIR, { recursive: true, force: true });
  await rm(UPLOAD_DIR, { recursive: true, force: true });
});

describe("file upload", () => {
  it("stores a valid file, derives metadata, updates quota and never exposes the storage key", async () => {
    const { client, userId } = await registerAndLogin("upload@example.com", "upload_user");
    const content = txt("Hello CloudVault\n");
    const checksum = createHash("sha256").update(content).digest("hex");

    const res = await client.uploadFiles([
      { buffer: content, filename: "Notes.txt", contentType: "text/plain" },
    ]);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const file = res.body.data[0];
    expect(file.name).toBe("Notes.txt");
    expect(file.mimeType).toBe("text/plain");
    expect(file.extension).toBe("txt");
    expect(file.category).toBe("DOCUMENTS");
    expect(file.size).toBe(content.length);
    expect(file.checksum).toBe(checksum);
    expect(file.status).toBe("ACTIVE");
    expect(JSON.stringify(res.body)).not.toContain("storageKey");
    expect(JSON.stringify(res.body)).not.toContain("storageName");
    expect(JSON.stringify(res.body)).not.toContain(userId);

    const row = await prisma.file.findUniqueOrThrow({ where: { id: file.id } });
    expect(row.storageKey.startsWith(`files/${userId}/`)).toBe(true);
    expect(row.storageKey).not.toContain("Notes.txt");
    const stored = await storageService.stat(row.storageKey);
    expect(stored.exists).toBe(true);
    expect(stored.size).toBe(content.length);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(Number(user.storageUsedBytes)).toBe(content.length);

    const notifications = await prisma.notification.findMany({ where: { userId } });
    expect(notifications.some((n) => n.type === "FILE_UPLOADED")).toBe(true);

    const activity = await prisma.activityLog.findMany({ where: { userId } });
    expect(activity.some((a) => a.action === "FILE_UPLOADED")).toBe(true);
  });

  it("derives MIME type and category from the validated signature, not the browser MIME", async () => {
    const { client } = await registerAndLogin("types@example.com", "types_user");

    const res = await client.uploadFiles([
      { buffer: png(), filename: "image.png", contentType: "application/octet-stream" },
      { buffer: pdf(), filename: "report.pdf", contentType: "text/plain" },
      { buffer: jpg(), filename: "photo.JPG", contentType: "image/png" },
      { buffer: svg(), filename: "drawing.svg", contentType: "image/svg+xml" },
    ]);

    expect(res.status).toBe(201);
    const byName = Object.fromEntries(
      (res.body.data as Array<{ name: string; mimeType: string; category: string }>).map((f) => [
        f.name,
        f,
      ]),
    );
    expect(byName["image.png"]?.mimeType).toBe("image/png");
    expect(byName["image.png"]?.category).toBe("IMAGES");
    expect(byName["report.pdf"]?.mimeType).toBe("application/pdf");
    expect(byName["report.pdf"]?.category).toBe("DOCUMENTS");
    expect(byName["photo.JPG"]?.mimeType).toBe("image/jpeg");
    expect(byName["drawing.svg"]?.mimeType).toBe("image/svg+xml");
  });

  it("uploads up to 10 files in one request and rejects 11", async () => {
    const { client } = await registerAndLogin("batch@example.com", "batch_user");

    const ten = Array.from({ length: 10 }, (_, index) => ({
      buffer: txt(`file ${index}`),
      filename: `file-${index}.txt`,
    }));
    const ok = await client.uploadFiles(ten);
    expect(ok.status).toBe(201);
    expect(ok.body.data).toHaveLength(10);

    const eleven = Array.from({ length: 11 }, (_, index) => ({
      buffer: txt(`more ${index}`),
      filename: `more-${index}.txt`,
    }));
    const tooMany = await client.uploadFiles(eleven);
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.code).toBe("VALIDATION_ERROR");

    const none = await client.uploadFiles([]);
    expect(none.status).toBe(400);
  });

  it("rejects blocked extensions, disallowed types, mismatched signatures and executables", async () => {
    const { client } = await registerAndLogin("validate@example.com", "validate_user");

    const cases: Array<{ buffer: Buffer; filename: string }> = [
      { buffer: Buffer.from("MZ fake exe"), filename: "tool.exe" },
      { buffer: Buffer.from("#!/bin/sh\necho hi"), filename: "run.sh" },
      { buffer: Buffer.from("<html><script>alert(1)</script></html>"), filename: "page.html" },
      { buffer: txt("not allowed"), filename: "data.bin" },
      { buffer: png(), filename: "not-really.jpg" },
      { buffer: Buffer.from("MZ\x90\x00 fake binary"), filename: "binary.txt" },
      { buffer: Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]), filename: "elf.png" },
    ];

    for (const item of cases) {
      const res = await client.uploadFiles([item]);
      expect(res.status, item.filename).toBe(415);
      expect(res.body.code, item.filename).toBe("UNSUPPORTED_MEDIA_TYPE");
    }

    // SVG content must not be served inline later; it is accepted here.
    const svgRes = await client.uploadFiles([{ buffer: svg(), filename: "ok.svg" }]);
    expect(svgRes.status).toBe(201);

    const rows = await prisma.file.count();
    expect(rows).toBe(1);
    expect(await storageObjectCount()).toBe(1);

    // Rejected uploads must not change the quota.
    const user = await prisma.user.findFirstOrThrow({ where: { email: "validate@example.com" } });
    expect(Number(user.storageUsedBytes)).toBe(svg().length);
  });

  it("rejects empty files and files over MAX_FILE_SIZE", async () => {
    const { client } = await registerAndLogin("limits@example.com", "limits_user");

    const empty = await client.uploadFiles([{ buffer: Buffer.alloc(0), filename: "empty.txt" }]);
    expect(empty.status).toBe(400);

    const big = Buffer.alloc(1024 * 1024 + 1, 0x41);
    const tooBig = await client.uploadFiles([{ buffer: big, filename: "big.txt" }]);
    expect(tooBig.status).toBe(413);
    expect(tooBig.body.code).toBe("FILE_TOO_LARGE");

    const user = await prisma.user.findFirstOrThrow({ where: { email: "limits@example.com" } });
    expect(Number(user.storageUsedBytes)).toBe(0);
    expect(await prisma.file.count()).toBe(0);
    expect(await storageObjectCount()).toBe(0);
  });

  it("sanitizes the original filename and keeps the physical name server-generated", async () => {
    const { client, userId } = await registerAndLogin("names@example.com", "names_user");

    const res = await client.uploadFiles([
      { buffer: txt("safe"), filename: "../../evil.txt" },
    ]);
    expect(res.status).toBe(201);
    expect(res.body.data[0].name).toBe("evil.txt");
    expect(res.body.data[0].name).not.toContain("/");

    const row = await prisma.file.findUniqueOrThrow({ where: { id: res.body.data[0].id } });
    expect(row.originalName).toBe("evil.txt");
    expect(row.storageKey.startsWith(`files/${userId}/`)).toBe(true);
    expect(row.storageKey).not.toContain("..");
    expect(row.storageKey).not.toContain("evil");

    // Even if the key were constructed from the name, the object is inside the root.
    expect(path.resolve(UPLOAD_DIR, row.storageKey).startsWith(path.resolve(UPLOAD_DIR))).toBe(true);
  });

  it("rejects duplicate names case-insensitively within one batch and against existing files", async () => {
    const { client, userId } = await registerAndLogin("dup@example.com", "dup_user");

    const first = await client.uploadFiles([{ buffer: txt("one"), filename: "Report.txt" }]);
    expect(first.status).toBe(201);

    const same = await client.uploadFiles([{ buffer: txt("two"), filename: "report.TXT" }]);
    expect(same.status).toBe(409);
    expect(same.body.code).toBe("FILE_NAME_CONFLICT");

    const inBatch = await client.uploadFiles([
      { buffer: txt("three"), filename: "Same.txt" },
      { buffer: txt("four"), filename: "same.txt" },
    ]);
    expect(inBatch.status).toBe(409);
    expect(inBatch.body.code).toBe("FILE_NAME_CONFLICT");

    // "Keep both" alias succeeds; the backend does not silently rename.
    const kept = await client.uploadFiles([{ buffer: txt("five"), filename: "Report (1).txt" }]);
    expect(kept.status).toBe(201);

    const rows = await prisma.file.findMany({ where: { userId } });
    expect(rows).toHaveLength(2);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(Number(user.storageUsedBytes)).toBe(txt("one").length + txt("five").length);
    expect(await storageObjectCount()).toBe(2);
  });
});

describe("storage quotas", () => {
  it("rejects uploads that exceed the limit and leaves quota and storage unchanged", async () => {
    await createFreePlan(20);
    const { client, userId } = await registerAndLogin("quota@example.com", "quota_user");

    const first = await client.uploadFiles([{ buffer: txt("0123456789"), filename: "a.txt" }]);
    expect(first.status).toBe(201);

    const second = await client.uploadFiles([{ buffer: txt("abcdefghijkl"), filename: "b.txt" }]);
    expect(second.status).toBe(413);
    expect(second.body.code).toBe("STORAGE_QUOTA_EXCEEDED");
    expect(second.body.details.requiredBytes).toBe(12);
    expect(second.body.details.availableBytes).toBe(10);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(Number(user.storageUsedBytes)).toBe(10);
    expect(await prisma.file.count({ where: { userId } })).toBe(1);
    expect(await storageObjectCount()).toBe(1);

    // Two rejected attempts within 24 hours create only one notification.
    const third = await client.uploadFiles([{ buffer: txt("abcdefghijkl"), filename: "c.txt" }]);
    expect(third.status).toBe(413);
    const limitNotifications = await prisma.notification.count({
      where: { userId, type: "STORAGE_LIMIT_REACHED" },
    });
    expect(limitNotifications).toBe(1);
  });

  it("serializes concurrent uploads with the user row lock", async () => {
    await createFreePlan(100);
    const { client, userId } = await registerAndLogin("race@example.com", "race_user");

    const payload = txt("x".repeat(70));
    const [first, second] = await Promise.all([
      client.uploadFiles([{ buffer: payload, filename: "race-1.txt" }]),
      client.uploadFiles([{ buffer: payload, filename: "race-2.txt" }]),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 413]);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const rows = await prisma.file.findMany({ where: { userId } });
    expect(Number(user.storageUsedBytes)).toBe(70);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.size).toBe(70n);
    expect(await storageObjectCount()).toBe(1);
  });

  it("uses the active subscription plan limit when one exists", async () => {
    await createFreePlan(10);
    const { client, userId } = await registerAndLogin("plan@example.com", "plan_user");

    const pro = await prisma.plan.create({
      data: {
        name: "Starter",
        slug: "starter",
        description: "Starter plan",
        storageLimitBytes: 1000n,
        monthlyPrice: "300.00",
        yearlyPrice: "3000.00",
        currency: "KES",
        isActive: true,
      },
    });
    await prisma.subscription.deleteMany({ where: { userId } });
    await prisma.subscription.create({
      data: {
        userId,
        planId: pro.id,
        status: "ACTIVE",
        billingInterval: "MONTHLY",
        startDate: new Date(),
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const res = await client.uploadFiles([{ buffer: txt("x".repeat(50)), filename: "ok.txt" }]);
    expect(res.status).toBe(201);

    const profile = await client.get("/users/me");
    expect(profile.status).toBe(200);
    expect(profile.body.data.storageLimitBytes).toBe(1000);
    expect(profile.body.data.storageAvailableBytes).toBe(950);
    expect(profile.body.data.overQuota).toBe(false);
  });
});

describe("file listing and details", () => {
  async function seedFiles(client: TestClient): Promise<void> {
    const res = await client.uploadFiles([
      { buffer: txt("aaa"), filename: "alpha.txt" },
      { buffer: txt("bbbb"), filename: "beta.txt" },
      { buffer: png("ppp"), filename: "cat.png" },
      { buffer: pdf(), filename: "Doc.pdf" },
      { buffer: txt("100% done"), filename: "percent 100%.txt" },
    ]);
    expect(res.status).toBe(201);
  }

  it("paginates, sorts, filters and searches active files", async () => {
    const { client } = await registerAndLogin("list@example.com", "list_user");
    await seedFiles(client);

    const page1 = await client.get("/files?page=1&pageSize=2&sort=name&dir=asc");
    expect(page1.status).toBe(200);
    expect(page1.body.meta).toEqual({ page: 1, pageSize: 2, total: 5, totalPages: 3 });
    expect(page1.body.data.map((f: { name: string }) => f.name)).toEqual([
      "alpha.txt",
      "beta.txt",
    ]);

    const page3 = await client.get("/files?page=3&pageSize=2&sort=name&dir=asc");
    expect(page3.body.data).toHaveLength(1);
    expect(page3.body.data[0].name).toBe("percent 100%.txt");

    const docs = await client.get("/files?category=DOCUMENTS");
    expect(docs.status).toBe(200);
    expect(docs.body.meta.total).toBe(4);

    const images = await client.get("/files?category=IMAGES");
    expect(images.body.meta.total).toBe(1);
    expect(images.body.data[0].name).toBe("cat.png");

    const bySize = await client.get("/files?sort=size&dir=desc");
    expect(bySize.body.data[0].name).toBe("Doc.pdf");

    const search = await client.get("/files?q=TA");
    expect(search.status).toBe(200);
    expect(search.body.data.map((f: { name: string }) => f.name)).toEqual(["beta.txt"]);

    const searchUpper = await client.get("/files?q=CA");
    expect(searchUpper.status).toBe(200);
    expect(searchUpper.body.data.map((f: { name: string }) => f.name)).toEqual(["cat.png"]);

    // LIKE wildcards are escaped: "%" matches only the literal percent sign.
    const wildcard = await client.get(`/files?q=${encodeURIComponent("%")}`);
    expect(wildcard.body.data.map((f: { name: string }) => f.name)).toEqual([
      "percent 100%.txt",
    ]);

    const noMatch = await client.get("/files?q=zzz");
    expect(noMatch.body.data).toEqual([]);
    expect(noMatch.body.meta.totalPages).toBe(0);
  });

  it("rejects unknown filter values and unknown parameters", async () => {
    const { client } = await registerAndLogin("filter@example.com", "filter_user");

    for (const query of [
      "category=NOT_A_CATEGORY",
      "sort=unknown",
      "dir=sideways",
      "page=0",
      "pageSize=101",
      "unknown=1",
      "folderId=not-a-uuid",
    ]) {
      const res = await client.get(`/files?${query}`);
      expect(res.status, query).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    }
  });

  it("filters by an owned folder and hides folders owned by other users", async () => {
    const { client, userId } = await registerAndLogin("folder@example.com", "folder_user");
    const other = await registerAndLogin("folder2@example.com", "folder_other");

    const folder = await prisma.folder.create({
      data: { userId, name: "Docs", depth: 0 },
    });
    const foreignFolder = await prisma.folder.create({
      data: { userId: other.userId, name: "Other", depth: 0 },
    });

    const empty = await client.get(`/files?folderId=${folder.id}`);
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);

    const foreign = await client.get(`/files?folderId=${foreignFolder.id}`);
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe("NOT_FOUND");
  });

  it("returns details for an owned active file and 404 for unknown or trashed files", async () => {
    const { client } = await registerAndLogin("details@example.com", "details_user");
    const uploaded = await client.uploadFiles([{ buffer: txt("details"), filename: "d.txt" }]);
    const id = uploaded.body.data[0].id as string;

    const details = await client.get(`/files/${id}`);
    expect(details.status).toBe(200);
    expect(details.body.data.id).toBe(id);
    expect(details.body.data.name).toBe("d.txt");

    expect((await client.get("/files/00000000-0000-0000-0000-000000000000")).status).toBe(404);
    expect((await client.get("/files/not-a-uuid")).status).toBe(400);

    await client.delete(`/files/${id}`);
    const trashed = await client.get(`/files/${id}`);
    expect(trashed.status).toBe(404);
    expect(trashed.body.code).toBe("NOT_FOUND");
  });
});

describe("downloads and previews", () => {
  it("streams downloads with safe headers, ETag and Range support", async () => {
    const { client } = await registerAndLogin("download@example.com", "download_user");
    const content = Buffer.from("0123456789");
    const uploaded = await client.uploadFiles([{ buffer: content, filename: "numbers.txt" }]);
    const file = uploaded.body.data[0];

    const full = await client
      .get(`/files/${file.id}/download`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(full.status).toBe(200);
    expect(Buffer.isBuffer(full.body)).toBe(true);
    expect((full.body as Buffer).toString()).toBe("0123456789");
    expect(full.headers["content-type"]).toBe("text/plain; charset=utf-8");
    expect(full.headers["content-length"]).toBe("10");
    expect(full.headers["accept-ranges"]).toBe("bytes");
    expect(full.headers["x-content-type-options"]).toBe("nosniff");
    expect(full.headers.etag).toBe(`"${file.checksum}"`);
    expect(full.headers["content-disposition"]).toContain("attachment");
    expect(full.headers["content-disposition"]).toContain("filename=\"numbers.txt\"");
    expect(full.headers["content-disposition"]).toContain("filename*=UTF-8''numbers.txt");

    const partial = await client
      .get(`/files/${file.id}/download`)
      .set("Range", "bytes=2-5")
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(partial.status).toBe(206);
    expect((partial.body as Buffer).toString()).toBe("2345");
    expect(partial.headers["content-range"]).toBe("bytes 2-5/10");
    expect(partial.headers["content-length"]).toBe("4");

    const suffix = await client
      .get(`/files/${file.id}/download`)
      .set("Range", "bytes=-3")
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(suffix.status).toBe(206);
    expect((suffix.body as Buffer).toString()).toBe("789");

    const unsatisfiable = await client.get(`/files/${file.id}/download`).set("Range", "bytes=50-60");
    expect(unsatisfiable.status).toBe(416);
    expect(unsatisfiable.headers["content-range"]).toBe("bytes */10");

    const notModified = await client
      .get(`/files/${file.id}/download`)
      .set("If-None-Match", `"${file.checksum}"`);
    expect(notModified.status).toBe(304);
    expect(notModified.text).toBe("");

    const activity = await prisma.activityLog.findMany({ where: { action: "FILE_DOWNLOADED" } });
    expect(activity.length).toBeGreaterThanOrEqual(1);
  });

  it("serves SVG and unknown preview types as attachments and images inline", async () => {
    const { client } = await registerAndLogin("preview@example.com", "preview_user");
    const uploaded = await client.uploadFiles([
      { buffer: svg(), filename: "image.svg" },
      { buffer: png(), filename: "photo.png" },
      { buffer: pdf(), filename: "paper.pdf" },
      { buffer: txt("plain"), filename: "plain.txt" },
    ]);
    const files = uploaded.body.data as Array<{ id: string; name: string }>;
    const idOf = (name: string): string => files.find((f) => f.name === name)!.id;

    const svgRes = await client.get(`/files/${idOf("image.svg")}/preview`);
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers["content-disposition"]).toContain("attachment");
    expect(svgRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(svgRes.headers["content-type"]).toContain("image/svg+xml");

    const pngRes = await client.get(`/files/${idOf("photo.png")}/preview`);
    expect(pngRes.status).toBe(200);
    expect(pngRes.headers["content-disposition"]).toContain("inline");
    expect(pngRes.headers["x-content-type-options"]).toBe("nosniff");

    const pdfRes = await client.get(`/files/${idOf("paper.pdf")}/preview`);
    expect(pdfRes.headers["content-disposition"]).toContain("inline");

    const txtRes = await client.get(`/files/${idOf("plain.txt")}/preview`);
    expect(txtRes.headers["content-disposition"]).toContain("attachment");
  });

  it("encodes non-ASCII filenames with RFC 5987 encoding", async () => {
    const { client } = await registerAndLogin("unicode@example.com", "unicode_user");
    const name = "Résumé 2026.txt";
    const uploaded = await client.uploadFiles([{ buffer: txt("cv"), filename: name }]);
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.data[0].name).toBe(name);

    const res = await client.get(`/files/${uploaded.body.data[0].id}/download`);
    expect(res.status).toBe(200);
    expect(res.headers["content-disposition"]).toContain("filename=\"R_sum_ 2026.txt\"");
    expect(res.headers["content-disposition"]).toContain(
      `filename*=UTF-8''${encodeURIComponent(name)}`,
    );
  });
});

describe("file deletion to Trash", () => {
  it("soft-deletes once, keeps quota and storage, and hides the file from active views", async () => {
    const { client, userId } = await registerAndLogin("trash@example.com", "trash_user");
    const uploaded = await client.uploadFiles([{ buffer: txt("trash me"), filename: "gone.txt" }]);
    const file = uploaded.body.data[0];

    const deleted = await client.delete(`/files/${file.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.status).toBe("TRASHED");
    expect(deleted.body.data.deletedAt).not.toBeNull();

    const row = await prisma.file.findUniqueOrThrow({ where: { id: file.id } });
    expect(row.status).toBe("TRASHED");
    expect(row.deletedAt).not.toBeNull();
    expect((await storageService.stat(row.storageKey)).exists).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(Number(user.storageUsedBytes)).toBe(txt("trash me").length);

    const list = await client.get("/files");
    expect(list.body.data).toEqual([]);

    // Repeated delete is idempotent and leaves deletedAt unchanged.
    const again = await client.delete(`/files/${file.id}`);
    expect(again.status).toBe(200);
    expect(again.body.data.deletedAt).toBe(deleted.body.data.deletedAt);

    const activity = await prisma.activityLog.findMany({ where: { action: "FILE_DELETED" } });
    expect(activity).toHaveLength(1);
  });
});

describe("IDOR and authentication", () => {
  it("returns 404 for every file endpoint when another user owns the file", async () => {
    const owner = await registerAndLogin("owner@example.com", "owner_user");
    const intruder = await registerAndLogin("intruder2@example.com", "intruder_two");

    const uploaded = await owner.client.uploadFiles([
      { buffer: txt("private"), filename: "secret.txt" },
    ]);
    const file = uploaded.body.data[0];

    const checks = [
      await intruder.client.get(`/files/${file.id}`),
      await intruder.client.get(`/files/${file.id}/download`),
      await intruder.client.get(`/files/${file.id}/preview`),
      await intruder.client.delete(`/files/${file.id}`),
    ];
    for (const res of checks) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
    }

    // The owner's file and quota are untouched.
    const row = await prisma.file.findUniqueOrThrow({ where: { id: file.id } });
    expect(row.status).toBe("ACTIVE");
  });

  it("requires authentication and CSRF on upload, delete and avatar routes", async () => {
    const anonymous = await new TestClient().init();
    expect((await anonymous.get("/files")).status).toBe(401);
    expect((await anonymous.get("/users/me/avatar")).status).toBe(401);

    const unauthUpload = await anonymous.agent
      .post(`${PREFIX}/files`)
      .set("X-CSRF-Token", anonymous.csrf)
      .attach("files", txt("x"), "x.txt");
    expect(unauthUpload.status).toBe(401);

    const { client } = await registerAndLogin("csrf-files@example.com", "csrf_files");
    const uploaded = await client.uploadFiles([{ buffer: txt("x"), filename: "x.txt" }]);

    const noCsrf = await client.agent
      .post(`${PREFIX}/files`)
      .attach("files", txt("y"), "y.txt");
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.code).toBe("CSRF_FAILURE");

    const deleteNoCsrf = await client.agent.delete(`${PREFIX}/files/${uploaded.body.data[0].id}`);
    expect(deleteNoCsrf.status).toBe(403);
    expect(deleteNoCsrf.body.code).toBe("CSRF_FAILURE");

    const avatarNoCsrf = await client.agent
      .post(`${PREFIX}/users/me/avatar`)
      .attach("avatar", png(), "a.png");
    expect(avatarNoCsrf.status).toBe(403);
  });
});

describe("avatar upload and removal", () => {
  it("stores a valid avatar, serves it only to its owner and removes it", async () => {
    const { client, userId } = await registerAndLogin("avatar@example.com", "avatar_user");
    const image = png("avatar-bytes");

    const uploaded = await client.uploadAvatar({ buffer: image, filename: "me.png" });
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.data.hasAvatar).toBe(true);
    expect(JSON.stringify(uploaded.body)).not.toContain("avatars/");
    expect(JSON.stringify(uploaded.body)).not.toContain("avatarStorageKey");

    const profile = await prisma.profile.findUniqueOrThrow({ where: { userId } });
    expect(profile.avatarStorageKey?.startsWith(`avatars/${userId}/`)).toBe(true);
    expect((await storageService.stat(profile.avatarStorageKey!)).exists).toBe(true);

    const served = await client
      .get("/users/me/avatar")
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      });
    expect(served.status).toBe(200);
    expect((served.body as Buffer).equals(image)).toBe(true);
    expect(served.headers["content-type"]).toBe("image/png");
    expect(served.headers["x-content-type-options"]).toBe("nosniff");
    expect(served.headers["content-disposition"]).toContain("inline");

    // Avatar storage is not counted in file quota.
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(Number(user.storageUsedBytes)).toBe(0);

    // Replacing removes the old object.
    const replaced = await client.uploadAvatar({ buffer: jpg(), filename: "me.jpg" });
    expect(replaced.status).toBe(200);
    const next = await prisma.profile.findUniqueOrThrow({ where: { userId } });
    expect(next.avatarStorageKey).not.toBe(profile.avatarStorageKey);
    expect((await storageService.stat(profile.avatarStorageKey!)).exists).toBe(false);
    expect((await storageService.stat(next.avatarStorageKey!)).exists).toBe(true);

    const removed = await client.delete("/users/me/avatar");
    expect(removed.status).toBe(200);
    expect(removed.body.data.hasAvatar).toBe(false);
    expect((await storageService.stat(next.avatarStorageKey!)).exists).toBe(false);
    expect((await client.get("/users/me/avatar")).status).toBe(404);

    // Removing again is idempotent.
    expect((await client.delete("/users/me/avatar")).status).toBe(200);
  });

  it("rejects wrong types, mismatched content, oversized and empty avatars", async () => {
    const { client, userId } = await registerAndLogin("bad-avatar@example.com", "bad_avatar");

    const wrongType = await client.uploadAvatar({
      buffer: GIF_HEAD,
      filename: "anim.gif",
      contentType: "image/gif",
    });
    expect(wrongType.status).toBe(415);
    expect(wrongType.body.code).toBe("UNSUPPORTED_MEDIA_TYPE");

    const mismatch = await client.uploadAvatar({
      buffer: png(),
      filename: "fake.jpg",
      contentType: "image/jpeg",
    });
    expect(mismatch.status).toBe(415);

    const tooBig = await client.uploadAvatar({
      buffer: Buffer.concat([WEBP_HEAD, Buffer.alloc(2 * 1024 * 1024)]),
      filename: "big.webp",
      contentType: "image/webp",
    });
    expect(tooBig.status).toBe(413);
    expect(tooBig.body.code).toBe("FILE_TOO_LARGE");

    const empty = await client.uploadAvatar({ buffer: Buffer.alloc(0), filename: "empty.png" });
    expect(empty.status).toBe(400);

    expect(await prisma.profile.findUnique({ where: { userId } })).toBeNull();
    expect(await storageObjectCount()).toBe(0);
  });

  it("requires a file field and keeps avatars private to their owner", async () => {
    const { client } = await registerAndLogin("avatar-field@example.com", "avatar_field");

    const missing = await client.post("/users/me/avatar", {});
    expect(missing.status).toBe(400);

    expect((await client.get("/users/me/avatar")).status).toBe(404);

    const other = await registerAndLogin("avatar-other@example.com", "avatar_other");
    expect((await other.client.get("/users/me/avatar")).status).toBe(404);
  });
});
