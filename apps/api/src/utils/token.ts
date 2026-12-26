import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { env } from "../config/env";

/** Generates an opaque URL-safe token with 256 bits of entropy. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Hashes an opaque token for storage. Tokens are never stored in plain form. */
export function hashOpaqueToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const csrfKey = createHash("sha256")
  .update(`${env.JWT_REFRESH_SECRET}:csrf`)
  .digest();

/** Creates a signed CSRF token: value.signature, both base64url. */
export function createCsrfToken(): string {
  const value = randomBytes(24).toString("base64url");
  const signature = createHmac("sha256", csrfKey).update(value).digest("base64url");
  return `${value}.${signature}`;
}

/** Checks that a CSRF token was issued by this server. */
export function isValidCsrfToken(token: string): boolean {
  const separator = token.indexOf(".");
  if (separator === -1) {
    return false;
  }

  const value = token.slice(0, separator);
  const providedSignature = token.slice(separator + 1);
  if (value.length === 0 || providedSignature.length === 0) {
    return false;
  }

  const expectedSignature = createHmac("sha256", csrfKey)
    .update(value)
    .digest("base64url");

  return safeEqual(providedSignature, expectedSignature);
}

/** Constant-time comparison for two strings of possibly different lengths. */
export function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    // Still compare to keep the time spent independent of the mismatch.
    timingSafeEqual(leftBuffer, leftBuffer);
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}
