import rateLimit, { MemoryStore } from "express-rate-limit";
import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error";

const authStore = new MemoryStore();
const sensitiveStore = new MemoryStore();
const userStore = new MemoryStore();
const sharePasswordStore = new MemoryStore();

/** Exposed so tests can clear counters between isolated cases. */
export const rateLimitStores = {
  authStore,
  sensitiveStore,
  userStore,
  sharePasswordStore,
};

const tooManyAttemptsHandler: RequestHandler = (_req, _res, next) => {
  next(AppError.tooManyRequests());
};

/** Baseline limit for every authentication endpoint, per IP. */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: authStore,
  handler: tooManyAttemptsHandler,
});

/** Stricter limit for endpoints that send email or create accounts. */
export const sensitiveAuthRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: sensitiveStore,
  handler: tooManyAttemptsHandler,
});

/** PRD §8: password attempts are rate-limited to 5 per minute per share and per IP. */
export const sharePasswordRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: sharePasswordStore,
  keyGenerator: (req) => `${req.params.token ?? "unknown"}:${req.ip ?? "anonymous"}`,
  handler: tooManyAttemptsHandler,
});

/** PRD §17.3 baseline: authenticated endpoints allow 300 requests/min/user. */
export const authenticatedRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: userStore,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? "anonymous",
  handler: tooManyAttemptsHandler,
});
