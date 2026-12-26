import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalStorageService } from "../src/services/storage/local-storage.service";
import { StorageObjectNotFoundError } from "../src/services/storage/storage.interface";

let root: string;
let storage: LocalStorageService;

beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "cloudvault-storage-"));
  storage = new LocalStorageService(root);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("LocalStorageService", () => {
  it("stores, reads, stats and deletes an object", async () => {
    const payload = Buffer.from("hello storage");
    await storage.put("files/user-1/object.txt", Readable.from(payload));

    expect(await storage.exists("files/user-1/object.txt")).toBe(true);
    expect(await storage.stat("files/user-1/object.txt")).toEqual({
      exists: true,
      size: payload.length,
    });

    const object = await storage.get("files/user-1/object.txt");
    const chunks: Buffer[] = [];
    for await (const chunk of object.stream) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).equals(payload)).toBe(true);
    expect(object.size).toBe(payload.length);

    await storage.delete("files/user-1/object.txt");
    expect(await storage.exists("files/user-1/object.txt")).toBe(false);

    // delete is idempotent; missing stat does not throw.
    await storage.delete("files/user-1/object.txt");
    expect(await storage.stat("files/user-1/object.txt")).toEqual({
      exists: false,
      size: 0,
    });
    expect(await storage.exists("files/user-1/object.txt")).toBe(false);
  });

  it("reads a byte range without returning the whole object", async () => {
    await storage.put("files/user-1/range.bin", Readable.from(Buffer.from("0123456789")));

    const object = await storage.get("files/user-1/range.bin", { start: 2, end: 5 });
    const chunks: Buffer[] = [];
    for await (const chunk of object.stream) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString()).toBe("2345");
    expect(object.size).toBe(10);
  });

  it("throws a not-found error when an object is missing", async () => {
    await expect(storage.get("files/user-1/missing.bin")).rejects.toBeInstanceOf(
      StorageObjectNotFoundError,
    );
  });

  it("rejects keys that escape the storage root", async () => {
    const badKeys = [
      "../outside.txt",
      "files/../../outside.txt",
      "files/user-1/../../outside.txt",
      "/etc/passwd",
      "files\\user-1\\object.txt",
      "files/user-1/object\0.txt",
      "",
      ".",
      "..",
      "files/./object.txt",
      "files//object.txt",
    ];

    for (const key of badKeys) {
      await expect(
        storage.put(key, Readable.from(Buffer.from("x"))),
      ).rejects.toThrow();
      expect(await storage.exists(key).catch(() => false)).toBe(false);
    }

  });
});
