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

const durationString = z
  .string()
  .regex(/^\d+(ms|s|m|h|d)$/, "Use a duration such as 15m, 1h or 7d");

// Empty values in .env mean "not configured", not an empty string.
const emptyToUndefined = (value: unknown): unknown =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalPort = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().min(1).max(65535).optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
    API_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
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
    MAIL_DIR: z.string().min(1).default("./var/mail"),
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

    JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
    JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
    ACCESS_TOKEN_EXPIRES_IN: durationString.default("15m"),
    REFRESH_TOKEN_EXPIRES_IN: durationString.default("7d"),

    ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
    ADMIN_USERNAME: z.preprocess(
      emptyToUndefined,
      z.string().min(3).max(30).optional(),
    ),
    ADMIN_PASSWORD: z.preprocess(
      emptyToUndefined,
      z.string().min(8).max(128).optional(),
    ),

    SMTP_HOST: optionalString,
    SMTP_PORT: optionalPort,
    RESEND_API_KEY: optionalString,
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,
    SMTP_FROM: optionalString,
    REDIS_URL: optionalString,
  })
  .superRefine((value, ctx) => {
    // Mock payments must never be available in production (PRD §22).
    if (value.NODE_ENV === "production" && value.MOCK_PAYMENTS_ENABLED) {
      ctx.addIssue({
        code: "custom",
        path: ["MOCK_PAYMENTS_ENABLED"],
        message: "MOCK_PAYMENTS_ENABLED must be false in production",
      });
    }

    // The first administrator is created by the seed, which cannot run without
    // these values in production (PRD §4.2).
    if (value.NODE_ENV === "production") {
      for (const key of ["ADMIN_EMAIL", "ADMIN_USERNAME", "ADMIN_PASSWORD"] as const) {
        if (value[key] === undefined) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} is required in production`,
          });
        }
      }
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
  /** Cookies are only marked Secure when served over HTTPS. */
  cookieSecure: parsed.data.NODE_ENV === "production",
};

export type Env = typeof env;
