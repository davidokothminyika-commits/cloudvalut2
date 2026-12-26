import type { UserRole } from "@cloudvault/shared";
import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error";

/**
 * Restricts a route to the given roles. Roles come from the database via
 * `authenticate`, never from the token, so a demoted admin loses access at once
 * (ADR 0004). A USER token on an admin route receives 403 FORBIDDEN.
 */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (req.user === undefined) {
      next(AppError.unauthenticated());
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(AppError.forbidden());
      return;
    }

    next();
  };
}
