import type { RequestHandler } from "express";

import { env } from "../config/env";
import { AppError } from "../utils/app-error";
import { readCookie } from "../utils/cookie-parser";
import { CSRF_COOKIE, CSRF_HEADER } from "../utils/cookies";
import { isValidCsrfToken, safeEqual } from "../utils/token";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF protection for every state-changing request (PRD §5.2, ADR 0003).
 *
 * Two independent checks:
 * 1. The Origin header, when present, must be the configured client origin.
 * 2. The `X-CSRF-Token` header must equal the signed `cv_csrf` cookie.
 *
 * The cookie is readable by the frontend on purpose; the header cannot be set
 * by a cross-site form post, which is the attack this blocks.
 */
export function csrfProtection(options: { exemptPaths?: string[] } = {}): RequestHandler {
  const exemptPaths = options.exemptPaths ?? [];

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method) || exemptPaths.includes(req.path)) {
      next();
      return;
    }

    const origin = req.headers.origin;
    if (origin !== undefined && origin !== env.CLIENT_URL) {
      next(AppError.csrfFailure());
      return;
    }

    const cookieToken = readCookie(req, CSRF_COOKIE);
    const headerValue = req.headers[CSRF_HEADER];
    const headerToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;

    if (
      cookieToken === null ||
      headerToken === undefined ||
      headerToken.length === 0 ||
      !isValidCsrfToken(cookieToken) ||
      !safeEqual(cookieToken, headerToken)
    ) {
      next(AppError.csrfFailure());
      return;
    }

    next();
  };
}
