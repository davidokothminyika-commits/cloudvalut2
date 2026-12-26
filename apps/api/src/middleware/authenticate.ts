import { USER_STATUS } from "@cloudvault/shared";
import type { Request, RequestHandler } from "express";

import type { AuthenticatedUser } from "../types/express";

import { tokenRepository } from "../repositories/token.repository";
import { userRepository } from "../repositories/user.repository";
import { verifyAccessToken } from "../utils/access-token";
import { AppError } from "../utils/app-error";
import { readCookie } from "../utils/cookie-parser";
import { ACCESS_COOKIE } from "../utils/cookies";

/**
 * Resolves the caller from the access cookie and the database (ADR 0002).
 *
 * The database read is deliberate: role, status and authVersion must be current
 * on every request, so a suspended account or a changed password takes effect
 * immediately even while an old JWT is still cryptographically valid.
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  void (async () => {
    const token = readCookie(req, ACCESS_COOKIE);
    if (token === null) {
      throw AppError.unauthenticated();
    }

    const claims = verifyAccessToken(token);
    if (claims === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const user = await userRepository.findById(claims.sub);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    if (user.status === USER_STATUS.SUSPENDED || user.status === USER_STATUS.DELETED) {
      throw AppError.accountInactive();
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      throw AppError.emailNotVerified();
    }

    if (user.authVersion !== claims.av) {
      throw AppError.unauthenticated("Your session ended. Log in again.");
    }

    // The access token belongs to one refresh-token row (its session). A
    // revoked or expired session stops working at once, not only when the
    // short-lived access token expires.
    if (typeof claims.sid !== "string") {
      throw AppError.unauthenticated("Your session ended. Log in again.");
    }

    const session = await tokenRepository.findRefreshTokenById(claims.sid);
    if (
      session === null ||
      session.userId !== user.id ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw AppError.unauthenticated("Your session ended. Log in again.");
    }

    req.sessionId = session.id;

    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      authVersion: user.authVersion,
      emailVerifiedAt: user.emailVerifiedAt,
      storageUsedBytes: user.storageUsedBytes,
      createdAt: user.createdAt,
    };

    next();
  })().catch(next);
};

/** Reads the authenticated user, or throws. Keeps controllers free of null checks. */
export function requireUser(req: Request): AuthenticatedUser {
  if (req.user === undefined) {
    throw AppError.unauthenticated();
  }
  return req.user;
}
