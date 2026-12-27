import { randomUUID } from "node:crypto";

import { PASSWORD_MIN_LENGTH, USER_STATUS } from "@cloudvault/shared";
import type { LoginInput, RegisterInput } from "@cloudvault/shared";
import type { Prisma, User } from "@prisma/client";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";
import { tokenRepository } from "../../repositories/token.repository";
import { userRepository } from "../../repositories/user.repository";
import { AppError } from "../../utils/app-error";
import { signAccessToken } from "../../utils/access-token";
import { durationToMs } from "../../utils/duration";
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "../../utils/password";
import { generateOpaqueToken, hashOpaqueToken } from "../../utils/token";
import { emailService } from "../email/email.service";
import { notificationService } from "../notification/notification.service";
import { identifierKey, ipKey, loginAttempts } from "../security/login-attempts";

const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthenticatedSession extends SessionTokens {
  user: User;
}

function verificationEmail(token: string): { subject: string; text: string } {
  const link = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;
  return {
    subject: "Verify your CloudVault email address",
    text: [
      "Welcome to CloudVault.",
      "",
      "Confirm your email address to activate your account:",
      link,
      "",
      "This link works once and expires in 24 hours.",
      "If you did not create this account, ignore this message.",
      "",
      `Sent: ${new Date().toISOString()} (UTC)`,
    ].join("\n"),
  };
}

function resetEmail(token: string): { subject: string; text: string } {
  const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    subject: "Reset your CloudVault password",
    text: [
      "A password reset was requested for your CloudVault account.",
      "",
      "Choose a new password here:",
      link,
      "",
      "This link works once and expires in 1 hour.",
      "If you did not request a reset, ignore this message. Your password is unchanged.",
      "",
      `Sent: ${new Date().toISOString()} (UTC)`,
    ].join("\n"),
  };
}

async function issueSession(user: User, familyId?: string): Promise<SessionTokens> {
  const refreshToken = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + durationToMs(env.REFRESH_TOKEN_EXPIRES_IN));

  const stored = await tokenRepository.createRefreshToken({
    userId: user.id,
    tokenHash: hashOpaqueToken(refreshToken),
    familyId: familyId ?? randomUUID(),
    expiresAt,
  });

  return {
    accessToken: signAccessToken(user.id, user.authVersion, stored.id),
    refreshToken,
  };
}

async function ensureUniqueUser(email: string, username: string): Promise<void> {
  const [emailOwner, usernameOwner] = await Promise.all([
    userRepository.findByEmail(email),
    userRepository.findByUsername(username),
  ]);

  if (emailOwner !== null || usernameOwner !== null) {
    const details: Record<string, string> = {};
    if (emailOwner !== null) {
      details.email = "An account with this email address already exists";
    }
    if (usernameOwner !== null) {
      details.username = "This username is already taken";
    }
    throw AppError.badRequest("That account already exists", details);
  }
}

export const authService = {
  /** Registration creates a PENDING_VERIFICATION account (PRD §5.1). */
  async register(input: RegisterInput): Promise<void> {
    await ensureUniqueUser(input.email, input.username);

    const passwordHash = await hashPassword(input.password);

    const user = await userRepository.create({
      fullName: input.fullName,
      username: input.username,
      email: input.email,
      passwordHash,
      status: USER_STATUS.PENDING_VERIFICATION,
    });

    const rawToken = generateOpaqueToken();
    await tokenRepository.createEmailToken({
      userId: user.id,
      tokenHash: hashOpaqueToken(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });

    const message = verificationEmail(rawToken);

    try {
      await emailService.send({ to: user.email, ...message });
    } catch (error) {
      // Without a delivered link the account could never be activated, and no
      // resend endpoint exists, so undo the registration and let the user retry.
      logger.error({ err: error, userId: user.id }, "Verification email failed");
      await prisma.user.delete({ where: { id: user.id } });
      throw AppError.internal("We could not send the verification email. Try again.");
    }
  },

  /** Activates an account from a single-use verification token (PRD §5.1). */
  async verifyEmail(rawToken: string): Promise<void> {
    const userId = await tokenRepository.consumeEmailToken(hashOpaqueToken(rawToken));

    if (userId === null) {
      throw AppError.badRequest("This verification link is invalid or has expired");
    }

    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.badRequest("This verification link is invalid or has expired");
    }

    if (user.status === USER_STATUS.PENDING_VERIFICATION) {
      const freePlan = await prisma.plan.findUnique({ where: { slug: "free" } });
      const ops: Prisma.PrismaPromise<unknown>[] = [
        prisma.user.update({
          where: { id: user.id },
          data: { status: USER_STATUS.ACTIVE, emailVerifiedAt: new Date() },
        }),
        prisma.notification.create({
          data: {
            userId: user.id,
            type: "REGISTRATION",
            title: "Welcome to CloudVault",
            message: "Your email address is confirmed and your account is active.",
          },
        }),
      ];
      if (freePlan !== null) {
        ops.push(
          prisma.subscription.create({
            data: {
              userId: user.id,
              planId: freePlan.id,
              status: "ACTIVE",
              billingInterval: "MONTHLY",
              startDate: new Date(),
              endDate: new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000),
            },
          }),
        );
      }
      await prisma.$transaction(ops);
    }
  },

  /** Authenticates with email or username (PRD §5.2). */
  async login(input: LoginInput, ip: string | undefined): Promise<AuthenticatedSession> {
    const identifier = input.identifier.toLowerCase();
    const idKey = identifierKey(identifier);
    const clientKey = ipKey(ip);

    if (loginAttempts.isBlocked(idKey) || loginAttempts.isBlocked(clientKey)) {
      throw AppError.tooManyRequests(
        "Too many failed attempts. Try again in 15 minutes.",
      );
    }

    const user = await userRepository.findByIdentifier(identifier);
    const passwordMatches = await verifyPassword(
      input.password,
      user?.passwordHash ?? null,
    );

    if (user === null || !passwordMatches) {
      // Keep the work factor constant and count both budgets independently.
      if (user === null) {
        await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
      }
      loginAttempts.recordFailure(idKey);
      loginAttempts.recordFailure(clientKey);
      throw AppError.invalidCredentials();
    }

    if (user.status === USER_STATUS.PENDING_VERIFICATION) {
      throw AppError.emailNotVerified();
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      throw AppError.accountInactive();
    }

    loginAttempts.reset(idKey);

    const tokens = await issueSession(user);
    return { ...tokens, user };
  },

  /** Rotates a refresh token; reuse revokes the whole family (ADR 0002). */
  async refresh(rawToken: string | null): Promise<AuthenticatedSession> {
    if (rawToken === null) {
      throw AppError.unauthenticated();
    }

    const stored = await tokenRepository.findRefreshTokenByHash(hashOpaqueToken(rawToken));
    if (stored === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    if (stored.revokedAt !== null) {
      await tokenRepository.revokeFamily(stored.familyId);
      await notificationService.create({
        userId: stored.userId,
        type: "SECURITY_ALERT",
        title: "Session reuse detected",
        message:
          "An old session token was used again. All sessions in that family were signed out. Change your password if you do not recognise this activity.",
      });
      logger.warn({ userId: stored.userId, familyId: stored.familyId }, "Refresh token reuse detected");
      throw AppError.unauthenticated("Your session ended. Log in again.");
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await tokenRepository.revokeRefreshToken(stored.id);
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const user = await userRepository.findById(stored.userId);
    if (user === null) {
      await tokenRepository.revokeFamily(stored.familyId);
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      await tokenRepository.revokeFamily(stored.familyId);
      throw AppError.accountInactive();
    }

    await tokenRepository.revokeRefreshToken(stored.id);
    const tokens = await issueSession(user, stored.familyId);

    return { ...tokens, user };
  },

  /** Revokes the presented refresh token. Safe to call without a session. */
  async logout(rawToken: string | null): Promise<void> {
    if (rawToken === null) {
      return;
    }

    const stored = await tokenRepository.findRefreshTokenByHash(hashOpaqueToken(rawToken));
    if (stored !== null && stored.revokedAt === null) {
      await tokenRepository.revokeRefreshToken(stored.id);
    }
  },

  /** Revokes every session and invalidates outstanding access tokens. */
  async logoutAll(userId: string): Promise<void> {
    await prisma.$transaction([
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: userId },
        data: { authVersion: { increment: 1 } },
      }),
    ]);
  },

  /**
   * Starts password recovery. The response is identical whether or not the
   * address exists (PRD §5.3), so this never reports which emails are known.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await userRepository.findByEmail(email);

    if (user === null || user.status === USER_STATUS.DELETED) {
      return;
    }

    const rawToken = generateOpaqueToken();
    await tokenRepository.invalidatePasswordResetTokens(user.id);
    await tokenRepository.createPasswordResetToken({
      userId: user.id,
      tokenHash: hashOpaqueToken(rawToken),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    });

    try {
      await emailService.send({ to: user.email, ...resetEmail(rawToken) });
    } catch (error) {
      // Never reveal delivery problems here; the caller gets the same response.
      logger.error({ err: error, userId: user.id }, "Password reset email failed");
    }
  },

  /** Completes recovery, revoking every existing session (PRD §5.3). */
  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      throw AppError.badRequest("The new password is too short");
    }

    const userId = await tokenRepository.consumePasswordResetToken(
      hashOpaqueToken(rawToken),
    );

    if (userId === null) {
      throw AppError.badRequest("This reset link is invalid or has expired");
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { passwordHash, authVersion: { increment: 1 } },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.passwordResetToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      }),
    ]);
  },
};
