// Runs the Prisma CLI with the repository-root .env loaded.
// The project keeps one .env at the workspace root (AGENTS.md §8); the Prisma
// CLI only searches the current directory and ./prisma, so it needs this shim.
// The CLI is launched with the current Node binary so no npx resolution is
// needed, which fails on some Windows shells.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import dotenv from "dotenv";

const require = createRequire(import.meta.url);
const rootEnvPath = path.resolve(process.cwd(), "../../.env");

if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const args = process.argv.slice(2);

if (args.length === 0) {
  console.error("Usage: node ./scripts/prisma.mjs <prisma arguments>");
  process.exit(1);
}

const prismaCliPath = require.resolve("prisma/build/index.js");

const result = spawnSync(process.execPath, [prismaCliPath, ...args], {
  stdio: "inherit",
  env: process.env,
});

if (result.error) {
  console.error(`Failed to run Prisma: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
