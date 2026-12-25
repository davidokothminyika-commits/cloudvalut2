import { existsSync } from "node:fs";
import path from "node:path";

import { TRASH_RETENTION_DAYS, DEFAULT_MAX_FILE_SIZE_BYTES } from "@cloudvault/shared";
import dotenv from "dotenv";
import { z } from "zod";

// The repository keeps a single .env at the workspace root. Support both the
// root file and an app-local file so scripts work from either working directory.
const rootEnvPath = path.resolve(process.cwd(), "../../.env");
const localEnvPath = path.resolve(process.cwd(), ".env");

if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}
if (existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath, override: true });
}

const booleanFromString = z
  .enum(["true", "false"])
  .default("true")
  .transform((value) => value === "true");

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
    API_URL: z.string().url().optional(),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL is required")
      .refine(
        (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
        "DATABASE_URL must be a PostgreSQL connection string",
      ),
    UPLOAD_DIR: z.string().min(1).default("./var/uploads"),
    MAX_FILE_SIZE: z.coerce
      .number()
      .int()
      .positive()
      .default(DEFAULT_MAX_FILE_SIZE_BYTES),
    TRASH_RETENTION_DAYS: z.coerce
      .number()
      .int()
      .positive()
      .default(TRASH_RETENTION_DAYS),
    MOCK_PAYMENTS_ENABLED: booleanFromString,
  })
  .superRefine((value, ctx) => {
    // Mock payments must never be available in production (PRD §22).
    if (value.NODE_ENV === "production" && value.MOCK_PAYMENTS_ENABLED) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MOCK_PAYMENTS_ENABLED"],
        message: "MOCK_PAYMENTS_ENABLED must be false in production",
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  console.error(`[config] Invalid environment configuration:\n${issues}`);
  console.error("[config] Copy .env.example to .env and fill in the values.");
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  isDevelopment: parsed.data.NODE_ENV === "development",
};

export type Env = typeof env;
