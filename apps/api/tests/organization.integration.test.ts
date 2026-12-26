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

  async patch(
    urlPath: string,
    body: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const req = this.agent
      .patch(`${PREFIX}${urlPath}`)
      .set("X-CSRF-Token", this.csrf)
      .send(body);
    for (const [key, value] of Object.entries(headers)) {
      req.set(key, value);
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }

  async delete(urlPath: string, headers: Record<string, string> = {}): Promise<Response> {
    const req = this.agent.delete(`${PREFIX}${urlPath}`).set("X-CSRF-Token", this.csrf);
    for (const [key, value] of Object.entries(headers)) {
      req.set(key, value);
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }

  async upload(
    files: Array<{ buffer: Buffer; filename: string; contentType?: string }>,
    fields: Record<string, string> = {},
  ): Promise<Response> {
    const req = this.agent.post(`${PREFIX}/files`).set("X-CSRF-Token", this.csrf);
    for (const [key, value] of Object.entries(fields)) {
      req.field(key, value);
    }
    for (const file of files) {
      req.attach("files", file.buffer, {
        filename: file.filename,
        contentType: file.contentType ?? "application/octet-stream",
      });
    }
    const res = await req;
    this.readCsrf(res);
    return res;
  }
}

const JPG_HEAD = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

function jpg(extra = "jpeg-data"): Buffer {
  return Buffer.concat([JPG_HEAD, Buffer.from(extra)]);
}

function txt(text: string): Buffer {
  return Buffer.from(text, "utf8");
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

async function createFolder(client: TestClient, name: string, parentId?: string): Promise<Response> {
  return client.post("/folders", {
    name,
    ...(parentId !== undefined ? { parentId } : {}),
  });
}

async function uploadOne(
  client: TestClient,
  filename: string,
  buffer: Buffer,
  folderId?: string,
): Promise<Response> {
  return client.upload([{ buffer, filename }], folderId !== undefined ? { folderId } : {});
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
  await createFreePlan(50 * 1024 * 1024);
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(MAIL_DIR, { recursive: true, force: true });
  await rm(UPLOAD_DIR, { recursive: true, force: true });
});

describe("folders", () => {
  it("creates nested folders, lists them with pagination and enforces depth and duplicate rules", async () => {
    const { client } = await registerAndLogin("folders@example.com", "folders_user");

    const root = await createFolder(client, "Work");
    expect(root.status).toBe(201);
    expect(root.body.data).toMatchObject({ name: "Work", parentId: null, depth: 0 });

    const child = await createFolder(client, "Reports", root.body.data.id as string);
    expect(child.status).toBe(201);
    expect(child.body.data).toMatchObject({ parentId: root.body.data.id, depth: 1 });

    const caseDuplicate = await createFolder(client, "REPORTS", root.body.data.id as string);
    expect(caseDuplicate.status).toBe(409);
    expect(caseDuplicate.body.code).toBe("FILE_NAME_CONFLICT");

    const list = await client.get("/folders?page=1&pageSize=1&sort=name&dir=asc");
    expect(list.status).toBe(200);
    expect(list.body.meta).toEqual({ page: 1, pageSize: 1, total: 2, totalPages: 2 });

    const roots = await client.get("/folders?parentId=root");
    expect(roots.status).toBe(200);
    expect(roots.body.data.map((f: { name: string }) => f.name)).toEqual(["Work"]);

    // Depth: root is 0; a folder at depth 20 is allowed, depth 21 is rejected.
    let parentId = root.body.data.id as string;
    for (let depth = 1; depth <= 20; depth += 1) {
      const created = await createFolder(client, `Level ${depth}`, parentId);
      expect(created.status, `depth ${depth}`).toBe(201);
      expect(created.body.data.depth).toBe(depth);
      parentId = created.body.data.id as string;
    }
    const tooDeep = await createFolder(client, "Level 21", parentId);
    expect(tooDeep.status).toBe(400);
    expect(tooDeep.body.code).toBe("FOLDER_DEPTH_EXCEEDED");

    const renamed = await client.patch(`/folders/${child.body.data.id}`, { name: "Quarterly" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.name).toBe("Quarterly");

    const renameConflict = await client.patch(`/folders/${child.body.data.id}`, {
      name: "LEVEL 1",
    });
    expect(renameConflict.status).toBe(409);
    expect(renameConflict.body.code).toBe("FILE_NAME_CONFLICT");
  });

  it("hides folders owned by other users on every folder route", async () => {
    const { client } = await registerAndLogin("fo1@example.com", "fo_user1");
    const other = await registerAndLogin("fo2@example.com", "fo_user2");
    const folder = await createFolder(client, "Private");
    const id = folder.body.data.id as string;

    expect((await other.client.get(`/folders/${id}`)).status).toBe(404);
    expect((await other.client.get(`/folders/${id}/files`)).status).toBe(404);
    expect((await other.client.patch(`/folders/${id}`, { name: "Hacked" })).status).toBe(404);
    expect((await other.client.delete(`/folders/${id}`)).status).toBe(404);
    expect((await other.client.delete(`/folders/${id}/permanent`)).status).toBe(404);
    expect((await createFolder(other.client, "Child", id)).status).toBe(404);
    const list = await other.client.get("/folders");
    expect(list.body.data).toEqual([]);
  });
});

describe("upload into folders and listing", () => {
  it("uploads into a folder, filters by folder and root, and blocks duplicates per folder", async () => {
    const { client } = await registerAndLogin("folders-files@example.com", "folders_files");
    const folder = await createFolder(client, "Docs");
    const folderId = folder.body.data.id as string;

    const inFolder = await uploadOne(client, "notes.txt", txt("in folder"), folderId);
    expect(inFolder.status).toBe(201);
    expect(inFolder.body.data[0]).toMatchObject({ folderId, favorite: false });

    const atRoot = await uploadOne(client, "notes.txt", txt("at root"));
    expect(atRoot.status).toBe(201);
    expect(atRoot.body.data[0].folderId).toBeNull();

    const duplicate = await uploadOne(client, "NOTES.txt", txt("dup"), folderId);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("FILE_NAME_CONFLICT");

    const foreignFolder = await createFolder(client, "Foreign");
    const other = await registerAndLogin("ff2@example.com", "ff_user2");
    expect((await uploadOne(other.client, "x.txt", txt("x"), folderId)).status).toBe(404);
    expect((await uploadOne(client, "x.txt", txt("x"), "00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect(foreignFolder.status).toBe(201);

    const rootList = await client.get("/files?folderId=root");
    expect(rootList.status).toBe(200);
    expect(rootList.body.data.map((f: { name: string }) => f.name)).toEqual(["notes.txt"]);
    expect(rootList.body.data[0].folderId).toBeNull();

    const folderList = await client.get(`/files?folderId=${folderId}`);
    expect(folderList.body.data.map((f: { folderId: string }) => f.folderId)).toEqual([folderId]);

    const folderRoute = await client.get(`/folders/${folderId}/files?page=1&pageSize=10`);
    expect(folderRoute.status).toBe(200);
    expect(folderRoute.body.data).toHaveLength(1);
    expect(folderRoute.body.data[0].name).toBe("notes.txt");

    // Uploading into another user's folder is a 404, not a 403.
    const otherUpload = await uploadOne(other.client, "y.txt", txt("y"), folderId);
    expect(otherUpload.status).toBe(404);
  });
});

describe("rename and move", () => {
  it("renames with extension validation, conflicts and optimistic concurrency", async () => {
    const { client } = await registerAndLogin("rename@example.com", "rename_user");
    const other = await registerAndLogin("rename2@example.com", "rename_other");

    const uploaded = await uploadOne(client, "photo.jpg", jpg());
    const file = uploaded.body.data[0] as { id: string; updatedAt: string };

    // Another file with a name to collide with.
    await uploadOne(client, "taken.jpg", jpg("other"));

    const renamed = await client.patch(
      `/files/${file.id}`,
      { name: "holiday.jpeg" },
      { "X-Expected-Updated-At": file.updatedAt },
    );
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({ name: "holiday.jpeg", extension: "jpeg" });

    const mismatch = await client.patch(`/files/${file.id}`, { name: "holiday.png" });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.code).toBe("EXTENSION_MISMATCH");

    const blocked = await client.patch(`/files/${file.id}`, { name: "holiday.exe" });
    expect(blocked.status).toBe(400);
    expect(blocked.body.code).toBe("EXTENSION_MISMATCH");

    const conflict = await client.patch(
      `/files/${file.id}`,
      { name: "TAKEN.JPG" },
      { "X-Expected-Updated-At": renamed.body.data.updatedAt as string },
    );
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("FILE_NAME_CONFLICT");

    const stale = await client.patch(
      `/files/${file.id}`,
      { name: "fresh.jpg" },
      { "X-Expected-Updated-At": "2020-01-01T00:00:00.000Z" },
    );
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe("CONFLICT_STALE");

    const badHeader = await client.patch(
      `/files/${file.id}`,
      { name: "fresh.jpg" },
      { "X-Expected-Updated-At": "not-a-date" },
    );
    expect(badHeader.status).toBe(400);

    const badName = await client.patch(`/files/${file.id}`, { name: ".." });
    expect(badName.status).toBe(400);

    expect((await other.client.patch(`/files/${file.id}`, { name: "stolen.jpg" })).status).toBe(404);

    // Trashed files cannot be renamed.
    await client.delete(`/files/${file.id}`);
    expect((await client.patch(`/files/${file.id}`, { name: "gone.jpg" })).status).toBe(404);
  });

  it("moves files between folders and root without changing storage usage", async () => {
    const { client, userId } = await registerAndLogin("move@example.com", "move_user");
    const other = await registerAndLogin("move2@example.com", "move_other");
    const folder = await createFolder(client, "Target");
    const folderId = folder.body.data.id as string;

    const uploaded = await uploadOne(client, "report.txt", txt("report"));
    const file = uploaded.body.data[0] as { id: string; updatedAt: string };
    const usageBefore = (
      await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    ).storageUsedBytes;

    const moved = await client.patch(
      `/files/${file.id}/move`,
      { folderId },
      { "X-Expected-Updated-At": file.updatedAt },
    );
    expect(moved.status).toBe(200);
    expect(moved.body.data.folderId).toBe(folderId);

    const usageAfter = (
      await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    ).storageUsedBytes;
    expect(usageAfter).toBe(usageBefore);

    // Same name already in the target folder blocks the move.
    const sameNameRoot = await uploadOne(client, "report.txt", txt("report2"));
    expect(sameNameRoot.status).toBe(201);
    const conflictMove = await client.patch(
      `/files/${sameNameRoot.body.data[0].id}/move`,
      { folderId },
      { "X-Expected-Updated-At": sameNameRoot.body.data[0].updatedAt as string },
    );
    expect(conflictMove.status).toBe(409);
    expect(conflictMove.body.code).toBe("FILE_NAME_CONFLICT");

    // Moving a file to root and back works when there is no conflict.
    const beta = await uploadOne(client, "beta.txt", txt("beta"));
    const betaId = beta.body.data[0].id as string;
    expect((await client.patch(`/files/${betaId}/move`, { folderId })).status).toBe(200);
    const backToRoot = await client.patch(`/files/${betaId}/move`, { folderId: null });
    expect(backToRoot.status).toBe(200);
    expect(backToRoot.body.data.folderId).toBeNull();

    const stale = await client.patch(
      `/files/${sameNameRoot.body.data[0].id}/move`,
      { folderId },
      { "X-Expected-Updated-At": "2020-01-01T00:00:00.000Z" },
    );
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe("CONFLICT_STALE");

    expect(
      (await other.client.patch(`/files/${file.id}/move`, { folderId: null })).status,
    ).toBe(404);
    expect((await client.patch(`/files/${file.id}/move`, { folderId: "nope" })).status).toBe(
      400,
    );
    const foreignFolder = await createFolder(other.client, "Other folder");
    expect(
      (await client.patch(`/files/${file.id}/move`, { folderId: foreignFolder.body.data.id }))
        .status,
    ).toBe(404);
  });
});

describe("favorites", () => {
  it("adds, lists, filters and removes favorites, and hides trashed favorites", async () => {
    const { client } = await registerAndLogin("fav@example.com", "fav_user");
    const other = await registerAndLogin("fav2@example.com", "fav_other");

    const uploaded = await uploadOne(client, "star.txt", txt("star"));
    const fileId = uploaded.body.data[0].id as string;
    const second = await uploadOne(client, "plain.txt", txt("plain"));

    const added = await client.post(`/favorites/${fileId}`);
    expect(added.status).toBe(201);
    expect(added.body.data).toMatchObject({ id: fileId, favorite: true });

    const repeated = await client.post(`/favorites/${fileId}`);
    expect(repeated.status).toBe(200);
    expect(await prisma.favorite.count()).toBe(1);

    const list = await client.get("/favorites");
    expect(list.status).toBe(200);
    expect(list.body.data.map((f: { id: string }) => f.id)).toEqual([fileId]);

    const filtered = await client.get("/files?favorite=true");
    expect(filtered.body.data.map((f: { id: string }) => f.id)).toEqual([fileId]);

    // Trashing hides the favorite from Favorites, but favoriting it is refused.
    await client.delete(`/files/${fileId}`);
    expect((await client.get("/favorites")).body.data).toEqual([]);
    const favoriteTrashed = await client.post(`/favorites/${fileId}`);
    expect(favoriteTrashed.status).toBe(409);
    expect(favoriteTrashed.body.code).toBe("FILE_TRASHED");

    // Trashed favorited files return after restore.
    const restored = await client.post(`/files/${fileId}/restore`);
    expect(restored.status).toBe(200);
    expect((await client.get("/favorites")).body.data.map((f: { id: string }) => f.id)).toEqual([
      fileId,
    ]);

    const removed = await client.delete(`/favorites/${fileId}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.favorite).toBe(false);
    expect((await client.delete(`/favorites/${fileId}`)).status).toBe(200);
    expect((await client.get("/favorites")).body.data).toEqual([]);

    expect((await other.client.post(`/favorites/${fileId}`)).status).toBe(404);
    expect((await other.client.delete(`/favorites/${fileId}`)).status).toBe(404);
    expect((await other.client.get("/favorites")).body.data).toEqual([]);

    // Existing favorite flag is reflected in listing.
    await client.post(`/favorites/${second.body.data[0].id}`);
    const filteredAgain = await client.get("/files?favorite=true");
    expect(filteredAgain.body.data[0]).toMatchObject({ favorite: true });
  });
});

describe("folder deletion and Trash", () => {
  it("soft-deletes a folder subtree and trashes active files with folderId preserved", async () => {
    const { client, userId } = await registerAndLogin("del@example.com", "del_user");
    const root = await createFolder(client, "Project");
    const rootId = root.body.data.id as string;
    const child = await createFolder(client, "2026", rootId);
    const childId = child.body.data.id as string;

    const rootFile = await uploadOne(client, "plan.txt", txt("plan"), rootId);
    const childFile = await uploadOne(client, "budget.txt", txt("budget"), childId);
    const alreadyTrashed = await uploadOne(client, "old.txt", txt("old"), childId);
    await client.delete(`/files/${alreadyTrashed.body.data[0].id}`);

    const usageBefore = (
      await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    ).storageUsedBytes;

    const deleted = await client.delete(`/folders/${rootId}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.deletedAt).not.toBeNull();

    const folders = await prisma.folder.findMany({
      where: { id: { in: [rootId, childId] } },
    });
    expect(folders.every((folder) => folder.deletedAt !== null)).toBe(true);

    const files = await prisma.file.findMany({
      where: {
        id: {
          in: [
            rootFile.body.data[0].id,
            childFile.body.data[0].id,
            alreadyTrashed.body.data[0].id,
          ] as string[],
        },
      },
    });
    expect(files.every((file) => file.status === "TRASHED" && file.deletedAt !== null)).toBe(true);
    expect(files.find((file) => file.id === childFile.body.data[0].id)?.folderId).toBe(childId);

    const usageAfter = (
      await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    ).storageUsedBytes;
    expect(usageAfter).toBe(usageBefore);

    // Restoring a file whose folder is still trashed is rejected.
    const restore = await client.post(`/files/${childFile.body.data[0].id}/restore`);
    expect(restore.status).toBe(409);
    expect(restore.body.code).toBe("ANCESTOR_TRASHED");

    // The trashed folder is not empty and cannot be permanently deleted.
    const permanentFolder = await client.delete(`/folders/${rootId}/permanent`);
    expect(permanentFolder.status).toBe(409);
    expect(permanentFolder.body.code).toBe("FOLDER_NOT_EMPTY");

    // Deleting the same folder again is idempotent.
    expect((await client.delete(`/folders/${rootId}`)).status).toBe(200);
  });

  it("permanently deletes empty folders only", async () => {
    const { client } = await registerAndLogin("folddel@example.com", "folddel_user");
    const empty = await createFolder(client, "Empty");
    const emptyId = empty.body.data.id as string;
    expect((await client.delete(`/folders/${emptyId}`)).status).toBe(200);
    expect((await client.delete(`/folders/${emptyId}/permanent`)).status).toBe(200);
    expect(await prisma.folder.findUnique({ where: { id: emptyId } })).toBeNull();

    const withChild = await createFolder(client, "Parent");
    const parentId = withChild.body.data.id as string;
    await createFolder(client, "Child", parentId);
    expect((await client.delete(`/folders/${parentId}`)).status).toBe(200);
    const refused = await client.delete(`/folders/${parentId}/permanent`);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe("FOLDER_NOT_EMPTY");
  });

  it("restores files to their folder, handles name conflicts, and keeps quota unchanged", async () => {
    const { client, userId } = await registerAndLogin("restore@example.com", "restore_user");
    const folder = await createFolder(client, "Inbox");
    const folderId = folder.body.data.id as string;

    const inFolder = await uploadOne(client, "letter.txt", txt("letter"), folderId);
    const fileId = inFolder.body.data[0].id as string;
    const original = inFolder.body.data[0] as { updatedAt: string; size: number };

    await client.delete(`/files/${fileId}`);
    const usageWhileTrashed = (
      await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    ).storageUsedBytes;
    expect(usageWhileTrashed).toBe(BigInt(original.size));

    // Restoring to a live folder with no conflict works via the Trash route.
    const restored = await client.post(`/trash/${fileId}/restore`);
    expect(restored.status).toBe(200);
    expect(restored.body.data).toMatchObject({ status: "ACTIVE", folderId, deletedAt: null });
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).storageUsedBytes,
    ).toBe(BigInt(original.size));

    const notifications = await prisma.notification.findMany({
      where: { userId, type: "FILE_RESTORED" },
    });
    expect(notifications).toHaveLength(1);

    // Name conflict in the target folder blocks restore.
    await client.delete(`/files/${fileId}`);
    const replacement = await uploadOne(client, "letter.txt", txt("new letter"), folderId);
    expect(replacement.status).toBe(201);
    const conflict = await client.post(`/files/${fileId}/restore`);
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("FILE_NAME_CONFLICT");

    // With the replacement also in Trash there is no active conflict.
    await client.delete(`/files/${replacement.body.data[0].id}`);
    const restoredAgain = await client.post(`/files/${fileId}/restore`);
    expect(restoredAgain.status).toBe(200);

    // Restoring an active file is idempotent.
    expect((await client.post(`/files/${fileId}/restore`)).status).toBe(200);
  });

  it("lists Trash with retention data and paginates", async () => {
    const { client } = await registerAndLogin("trash@example.com", "trash_user");
    const other = await registerAndLogin("trash2@example.com", "trash_other");

    for (const name of ["a.txt", "b.txt", "c.txt"]) {
      const uploaded = await uploadOne(client, name, txt(name));
      await client.delete(`/files/${uploaded.body.data[0].id}`);
    }
    const otherFile = await uploadOne(other.client, "other.txt", txt("other"));
    await other.client.delete(`/files/${otherFile.body.data[0].id}`);

    const page = await client.get("/trash?page=1&pageSize=2&sort=name&dir=asc");
    expect(page.status).toBe(200);
    expect(page.body.data.map((f: { name: string }) => f.name)).toEqual(["a.txt", "b.txt"]);
    expect(page.body.meta).toMatchObject({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
    expect(page.body.meta.retentionDays).toBe(30);
    expect(page.body.data[0].daysRemaining).toBeGreaterThanOrEqual(29);
    expect(page.body.data[0].daysRemaining).toBeLessThanOrEqual(30);

    const all = await client.get("/trash");
    expect(all.body.data.map((f: { name: string }) => f.name).sort()).toEqual([
      "a.txt",
      "b.txt",
      "c.txt",
    ]);

    const bad = await client.get("/trash?q=nope");
    expect(bad.status).toBe(400);
  });

  it("permanently deletes a trashed file, frees quota and removes the stored object", async () => {
    const { client, userId } = await registerAndLogin("purge@example.com", "purge_user");
    const other = await registerAndLogin("purge2@example.com", "purge_other");

    const uploaded = await uploadOne(client, "gone.txt", txt("1234567890"));
    const file = uploaded.body.data[0] as { id: string; size: number };
    const row = await prisma.file.findUniqueOrThrow({ where: { id: file.id } });

    // Active files cannot be permanently deleted.
    const activeAttempt = await client.delete(`/files/${file.id}/permanent`);
    expect(activeAttempt.status).toBe(400);

    await client.delete(`/files/${file.id}`);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).storageUsedBytes,
    ).toBe(BigInt(file.size));

    expect((await other.client.delete(`/files/${file.id}/permanent`)).status).toBe(404);
    expect((await other.client.delete(`/trash/${file.id}`)).status).toBe(404);

    const purged = await client.delete(`/files/${file.id}/permanent`);
    expect(purged.status).toBe(200);
    expect(purged.body.data).toEqual({
      deletedCount: 1,
      freedBytes: file.size,
      failedCount: 0,
    });

    expect(await prisma.file.findUnique({ where: { id: file.id } })).toBeNull();
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).storageUsedBytes,
    ).toBe(0n);
    expect(await storageService.exists(row.storageKey)).toBe(false);

    // Already purged files return 404.
    expect((await client.delete(`/files/${file.id}/permanent`)).status).toBe(404);
  });

  it("handles a missing physical object during permanent deletion and decrements once", async () => {
    const { client, userId } = await registerAndLogin("missing@example.com", "missing_user");
    const uploaded = await uploadOne(client, "lost.txt", txt("lost bytes"));
    const file = uploaded.body.data[0] as { id: string; size: number };
    const row = await prisma.file.findUniqueOrThrow({ where: { id: file.id } });

    await client.delete(`/files/${file.id}`);
    await storageService.delete(row.storageKey);

    const purged = await client.delete(`/trash/${file.id}`);
    expect(purged.status).toBe(200);
    expect(purged.body.data.deletedCount).toBe(1);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).storageUsedBytes,
    ).toBe(0n);
  });

  it("empties Trash without touching active files or other users' files", async () => {
    const { client, userId } = await registerAndLogin("empty@example.com", "empty_user");
    const other = await registerAndLogin("empty2@example.com", "empty_other");

    const first = await uploadOne(client, "one.txt", txt("one"));
    const second = await uploadOne(client, "two.txt", txt("two"));
    const active = await uploadOne(client, "keep.txt", txt("keep"));
    const otherFile = await uploadOne(other.client, "theirs.txt", txt("theirs"));

    await client.delete(`/files/${first.body.data[0].id}`);
    await client.delete(`/files/${second.body.data[0].id}`);
    await other.client.delete(`/files/${otherFile.body.data[0].id}`);

    const result = await client.delete("/trash");
    expect(result.status).toBe(200);
    expect(result.body.data.deletedCount).toBe(2);
    expect(result.body.data.freedBytes).toBe(
      (first.body.data[0].size as number) + (second.body.data[0].size as number),
    );
    expect(result.body.data.failedCount).toBe(0);

    expect(await prisma.file.findUnique({ where: { id: active.body.data[0].id } })).not.toBeNull();
    expect(
      await prisma.file.findUnique({ where: { id: otherFile.body.data[0].id } }),
    ).not.toBeNull();
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).storageUsedBytes,
    ).toBe(BigInt(active.body.data[0].size as number));

    const again = await client.delete("/trash");
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ deletedCount: 0, freedBytes: 0, failedCount: 0 });
  });
});

describe("recent and search", () => {
  it("lists recent files and searches active files only", async () => {
    const { client } = await registerAndLogin("recent@example.com", "recent_user");
    const one = await uploadOne(client, "first.txt", txt("first"));
    const two = await uploadOne(client, "second.txt", txt("second"));
    const trashed = await uploadOne(client, "third.txt", txt("third"));
    await client.delete(`/files/${trashed.body.data[0].id}`);

    const recent = await client.get("/files/recent?limit=1");
    expect(recent.status).toBe(200);
    expect(recent.body.data).toHaveLength(1);
    expect(recent.body.data[0].id).toBe(two.body.data[0].id);

    const search = await client.get("/files/search?q=first");
    expect(search.status).toBe(200);
    expect(search.body.data.map((f: { id: string }) => f.id)).toEqual([one.body.data[0].id]);

    const noResults = await client.get("/files/search?q=third");
    expect(noResults.body.data).toEqual([]);

    expect((await client.get("/files/search")).status).toBe(400);
    expect((await client.get("/files/search?q=")).status).toBe(400);
    expect((await client.get("/files/recent?limit=0")).status).toBe(400);
    expect((await client.get("/files/recent?limit=51")).status).toBe(400);
  });
});

describe("Phase 4 security", () => {
  it("requires authentication and CSRF on new routes", async () => {
    const { client } = await registerAndLogin("sec@example.com", "sec_user");
    const folder = await createFolder(client, "Docs");
    const folderId = folder.body.data.id as string;
    const uploaded = await uploadOne(client, "secure.txt", txt("secure"));
    const fileId = uploaded.body.data[0].id as string;
    await client.delete(`/files/${fileId}`);

    // Anonymous client with a valid CSRF token still gets 401 on protected routes.
    const anon = await new TestClient().init();
    const expect401 = async (
      label: string,
      call: Promise<Response>,
    ): Promise<void> => {
      const res = await call;
      expect(res.status, label).toBe(401);
    };

    await expect401("get /folders", anon.get("/folders"));
    await expect401("get /folders/:id", anon.get(`/folders/${folderId}`));
    await expect401("get /folders/:id/files", anon.get(`/folders/${folderId}/files`));
    await expect401("get /trash", anon.get("/trash"));
    await expect401("get /favorites", anon.get("/favorites"));
    await expect401("get /files/recent", anon.get("/files/recent"));
    await expect401("get /files/search", anon.get("/files/search?q=a"));
    await expect401("post /folders", anon.post("/folders", { name: "Anon" }));
    await expect401("patch /folders/:id", anon.patch(`/folders/${folderId}`, { name: "X" }));
    await expect401("delete /folders/:id", anon.delete(`/folders/${folderId}`));
    await expect401(
      "delete /folders/:id/permanent",
      anon.delete(`/folders/${folderId}/permanent`),
    );
    await expect401("patch /files/:id", anon.patch(`/files/${fileId}`, { name: "x.txt" }));
    await expect401("patch /files/:id/move", anon.patch(`/files/${fileId}/move`, { folderId }));
    await expect401("post /files/:id/restore", anon.post(`/files/${fileId}/restore`));
    await expect401(
      "delete /files/:id/permanent",
      anon.delete(`/files/${fileId}/permanent`),
    );
    await expect401("post /trash/:id/restore", anon.post(`/trash/${fileId}/restore`));
    await expect401("delete /trash/:id", anon.delete(`/trash/${fileId}`));
    await expect401("delete /trash", anon.delete("/trash"));
    await expect401("post /favorites/:fileId", anon.post(`/favorites/${fileId}`));
    await expect401("delete /favorites/:fileId", anon.delete(`/favorites/${fileId}`));

    // A logged-in agent without the CSRF header is rejected.
    const csrfFolder = await client.agent
      .post(`${PREFIX}/folders`)
      .send({ name: "No CSRF header" });
    expect(csrfFolder.status).toBe(403);
    expect(csrfFolder.body.code).toBe("CSRF_FAILURE");

    const csrfMove = await client.agent
      .patch(`${PREFIX}/files/${fileId}/move`)
      .send({ folderId: null });
    expect(csrfMove.status).toBe(403);
    expect(csrfMove.body.code).toBe("CSRF_FAILURE");
  });
});
