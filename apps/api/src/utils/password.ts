import { BCRYPT_COST } from "@cloudvault/shared";
import bcrypt from "bcrypt";

/** Hash a password with bcrypt at the PRD cost factor (PRD §5.1). */
export function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_COST);
}

/**
 * Compare a candidate password with a stored hash. Returns false for a missing
 * hash so callers do not branch on whether an account exists.
 */
export function verifyPassword(
  plainPassword: string,
  passwordHash: string | null,
): Promise<boolean> {
  if (passwordHash === null) {
    return Promise.resolve(false);
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * A real-comparison hash used to keep login timing similar when the account
 * does not exist. It is hashed once at startup at the same cost factor.
 */
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "cloudvault-timing-equaliser-not-a-password",
  BCRYPT_COST,
);
