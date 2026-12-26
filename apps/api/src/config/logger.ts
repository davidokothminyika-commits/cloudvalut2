import pino from "pino";

import { env } from "./env";

/**
 * Structured logger. Sensitive fields are redacted so credentials, cookies and
 * tokens never reach the log output (AGENTS.md §16.9).
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      "req.headers['x-csrf-token']",
      "res.headers['set-cookie']",
      "password",
      "passwordHash",
      "token",
      "*.password",
      "*.passwordHash",
      "*.passwordConfirm",
      "*.token",
      "*.tokenHash",
      "*.refreshToken",
      "*.accessToken",
      "*.csrfToken",
      "*.secret",
      "*.hash",
    ],
    censor: "[redacted]",
  },
  transport: env.isDevelopment
    ? { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:standard" } }
    : undefined,
});
