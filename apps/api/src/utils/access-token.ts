import { randomUUID } from "node:crypto";

import jwt, { type JwtPayload } from "jsonwebtoken";

import { env } from "../config/env";
import { durationToMs } from "./duration";

export interface AccessTokenClaims extends JwtPayload {
  sub: string;
  /** authVersion at issue time; a stale value invalidates the token. */
  av: number;
  /** Refresh-token row that this session belongs to. */
  sid?: string;
  jti: string;
}

export function signAccessToken(
  userId: string,
  authVersion: number,
  sessionId: string,
): string {
  return jwt.sign({ av: authVersion, sid: sessionId }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: Math.floor(durationToMs(env.ACCESS_TOKEN_EXPIRES_IN) / 1000),
    algorithm: "HS256",
  });
}

/**
 * Verifies an access token. Returns null for any invalid, expired or malformed
 * token so callers respond with a single unauthenticated error.
 */
export function verifyAccessToken(token: string): AccessTokenClaims | null {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.av !== "number"
    ) {
      return null;
    }

    return decoded as AccessTokenClaims;
  } catch {
    return null;
  }
}
