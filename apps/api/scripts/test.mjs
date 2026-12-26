// Runs the API test suite against an isolated PostgreSQL database.
// Usage: node scripts/test.mjs [extra vitest args]
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

const require = createRequire(import.meta.url);
const rootEnvPath = path.resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const baseUrl = process.env.DATABASE_URL;
if (baseUrl === undefined) {
  console.error("DATABASE_URL is required to run tests.");
  process.exit(1);
}

const testUrl = new URL(baseUrl);
const testDatabase = "cloudvault_test";
testUrl.pathname = `/${testDatabase}`;

const adminUrl = new URL(baseUrl);
adminUrl.pathname = "/postgres";

const prisma = new PrismaClient({ datasources: { db: { url: adminUrl.toString() } } });

async function ensureTestDatabase() {
  const rows = await prisma.$queryRaw`
    SELECT datname FROM pg_database WHERE datname = ${testDatabase}
  `;
  if (rows.length === 0) {
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${testDatabase}"`);
  }
}

async function run() {
  await ensureTestDatabase();
  await prisma.$disconnect();

  const testEnv = {
    ...process.env,
    NODE_ENV: "test",
    DATABASE_URL: testUrl.toString(),
    MAIL_DIR: "./var/test-mail",
    UPLOAD_DIR: "./var/test-uploads",
    // Small cap in tests so the FILE_TOO_LARGE path is exercised cheaply.
    MAX_FILE_SIZE: "1048576",
    LOG_LEVEL: "warn",
    ADMIN_EMAIL: "admin@cloudvault.local",
    ADMIN_USERNAME: "admin",
    ADMIN_PASSWORD: "AdminVault2026!",
  };

  const prismaCliPath = require.resolve("prisma/build/index.js");
  const migrate = spawnSync(process.execPath, [prismaCliPath, "migrate", "deploy"], {
    stdio: "inherit",
    env: testEnv,
  });
  if (migrate.status !== 0) {
    process.exit(migrate.status ?? 1);
  }

  const vitestCliPath = require.resolve("vitest/vitest.mjs");
  const vitest = spawnSync(process.execPath, [vitestCliPath, "run", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: testEnv,
  });

  process.exit(vitest.status ?? 1);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
