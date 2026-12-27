import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { Readable } from "node:stream";

import { AVATAR_MAX_SIZE_BYTES, USER_STATUS } from "@cloudvault/shared";
import type { Profile, User } from "@prisma/client";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";
import { userRepository } from "../../repositories/user.repository";
import { tokenRepository } from "../../repositories/token.repository";
import { AppError } from "../../utils/app-error";
import { hashPassword, verifyPassword } from "../../utils/password";
import { generateOpaqueToken, hashOpaqueToken } from "../../utils/token";
import { emailService } from "../email/email.service";
import { notificationService } from "../notification/notification.service";
import { storageService } from "../storage";
import { avatarMimeTypeForKey, validateAvatarFile } from "../storage/file-validation";
import { buildUsage, resolveStorageLimitBytes } from "../storage/quota.service";

const USERNAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_CHANGE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Tombstone owner for payment records after account deletion (PRD §5.4).
 * Payment.userId is RESTRICT so financial history is kept, not deleted.
 */
const TOMBSTONE_USER_ID = "00000000-0000-0000-0000-000000000001";

export interface ProfileDto {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: string;
  status: string;
  bio: string | null;
  emailVerifiedAt: string | null;
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageAvailableBytes: number;
  overQuota: boolean;
  hasAvatar: boolean;
  createdAt: string;
}

export interface SessionDto {
  id: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

export interface UpdateProfileInput {
  fullName?: string;
  username?: string;
  bio?: string | null;
}

async function toProfileDto(
  user: User,
  bio: string | null,
  avatarStorageKey: string | null,
): Promise<ProfileDto> {
  const limitBytes = await resolveStorageLimitBytes(user.id);
  const usage = buildUsage(Number(user.storageUsedBytes), limitBytes);

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    role: user.role,
    status: user.status,
    bio,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    storageUsedBytes: usage.usedBytes,
    storageLimitBytes: usage.limitBytes,
    storageAvailableBytes: usage.availableBytes,
    overQuota: usage.overQuota,
    hasAvatar: avatarStorageKey !== null,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface AvatarStream {
  stream: Readable;
  size: number;
  mimeType: string;
}

export const userService = {
  async getProfile(userId: string): Promise<ProfileDto> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const profile = await prisma.profile.findUnique({ where: { userId } });
    return toProfileDto(user, profile?.bio ?? null, profile?.avatarStorageKey ?? null);
  },

  /** Updates the profile. Username changes are limited to once every 30 days. */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<ProfileDto> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    if (input.username !== undefined && input.username !== user.username) {
      const lastChange = user.usernameChangedAt?.getTime() ?? 0;
      if (Date.now() - lastChange < USERNAME_COOLDOWN_MS) {
        throw AppError.badRequest("Usernames can be changed once every 30 days", {
          username: "You changed your username recently",
        });
      }

      const owner = await userRepository.findByUsername(input.username);
      if (owner !== null && owner.id !== userId) {
        throw AppError.badRequest("That username is already taken", {
          username: "This username is already taken",
        });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextUser = await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.username !== undefined && input.username !== user.username
            ? { username: input.username, usernameChangedAt: new Date() }
            : {}),
        },
      });

      if (input.bio !== undefined) {
        await tx.profile.upsert({
          where: { userId },
          create: { userId, bio: input.bio },
          update: { bio: input.bio },
        });
      }

      return nextUser;
    });

    const profile = await prisma.profile.findUnique({ where: { userId } });
    return toProfileDto(updated, profile?.bio ?? null, profile?.avatarStorageKey ?? null);
  },

  /** Verifies the current password, then signs every session out (ADR 0002). */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw AppError.badRequest("Your current password is incorrect", {
        currentPassword: "Your current password is incorrect",
      });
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
    ]);
  },

  /** Lists live sessions; `currentSessionId` comes from the access token. */
  async listSessions(
    userId: string,
    currentSessionId: string | undefined,
  ): Promise<SessionDto[]> {
    const sessions = await tokenRepository.listActiveSessions(userId);

    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      current: currentSessionId === session.id,
    }));
  },

  /**
   * Starts an email change (PRD §5.4). A token is sent to the new address and
   * the old address is told a change was requested. Nothing changes until the
   * token is confirmed.
   */
  async requestEmailChange(userId: string, newEmail: string): Promise<void> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    if (newEmail === user.email) {
      throw AppError.badRequest("That is already your email address", {
        newEmail: "This is already your email address",
      });
    }

    const owner = await userRepository.findByEmail(newEmail);
    if (owner !== null && owner.id !== userId) {
      throw AppError.badRequest("That email address is already in use", {
        newEmail: "An account with this email address already exists",
      });
    }

    await tokenRepository.invalidateEmailChangeTokens(userId);

    const rawToken = generateOpaqueToken();
    await tokenRepository.createEmailChangeToken({
      userId,
      newEmail,
      tokenHash: hashOpaqueToken(rawToken),
      expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_MS),
    });

    const link = `${env.CLIENT_URL}/confirm-email-change?token=${encodeURIComponent(rawToken)}`;

    try {
      await emailService.send({
        to: newEmail,
        subject: "Confirm your new CloudVault email address",
        text: [
          "You asked to change the email address on your CloudVault account.",
          "",
          "Confirm the change here:",
          link,
          "",
          "This link works once and expires in 24 hours.",
          "If you did not ask for this, ignore this message.",
          "",
          `Sent: ${new Date().toISOString()} (UTC)`,
        ].join("\n"),
      });
    } catch (error) {
      await tokenRepository.invalidateEmailChangeTokens(userId);
      logger.error({ err: error, userId }, "Email change verification email failed");
      throw AppError.internal("We could not send the confirmation email. Try again.");
    }

    // The old address is told about the pending change so the owner notices
    // an attempt they did not start. Delivery problems never fail the request.
    try {
      await emailService.send({
        to: user.email,
        subject: "CloudVault email change requested",
        text: [
          "An email change was requested for your CloudVault account.",
          "",
          "If this was you, confirm it from the link sent to the new address.",
          "If it was not you, change your password now.",
          "",
          `Sent: ${new Date().toISOString()} (UTC)`,
        ].join("\n"),
      });
    } catch (error) {
      logger.error({ err: error, userId }, "Old-address email change notice failed");
    }

    await notificationService.create({
      userId,
      type: "SECURITY_ALERT",
      title: "Email change requested",
      message: "A new email address is waiting for confirmation. Your current email is unchanged.",
    });
  },

  /** Applies a confirmed email change and invalidates old access tokens. */
  async confirmEmailChange(userId: string, rawToken: string): Promise<ProfileDto> {
    const consumed = await tokenRepository.consumeEmailChangeToken(
      hashOpaqueToken(rawToken),
      userId,
    );

    if (consumed === null) {
      throw AppError.badRequest("This confirmation link is invalid or has expired");
    }

    const owner = await userRepository.findByEmail(consumed.newEmail);
    if (owner !== null && owner.id !== userId) {
      throw AppError.badRequest("That email address is already in use", {
        newEmail: "An account with this email address already exists",
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextUser = await tx.user.update({
        where: { id: userId },
        data: {
          email: consumed.newEmail,
          emailVerifiedAt: new Date(),
          authVersion: { increment: 1 },
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: "SECURITY_ALERT",
          title: "Email address updated",
          message: "Your CloudVault email address was changed and confirmed.",
        },
      });

      return nextUser;
    });

    const profile = await prisma.profile.findUnique({ where: { userId } });
    return toProfileDto(updated, profile?.bio ?? null, profile?.avatarStorageKey ?? null);
  },

  /**
   * Deletes the caller's account after password and username confirmation
   * (PRD §5.4). Files and folders are soft-deleted, share links revoked,
   * payment records moved to a tombstone user, and all sessions ended.
   */
  async deleteAccount(
    userId: string,
    password: string,
    confirmUsername: string,
  ): Promise<void> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const matches = await verifyPassword(password, user.passwordHash);
    if (!matches) {
      throw AppError.badRequest("Your password is incorrect", {
        password: "Your password is incorrect",
      });
    }

    if (confirmUsername !== user.username) {
      throw AppError.badRequest("Type your username to confirm deletion", {
        confirmUsername: "The username does not match",
      });
    }

    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const tombstone = await tx.user.upsert({
        where: { id: TOMBSTONE_USER_ID },
        create: {
          id: TOMBSTONE_USER_ID,
          fullName: "Deleted user",
          username: "deleted_user_tombstone",
          email: "deleted-user@tombstone.invalid",
          passwordHash: "!locked",
          role: "USER",
          status: USER_STATUS.DELETED,
          deletedAt: now,
        },
        update: {},
      });

      await tx.payment.updateMany({
        where: { userId },
        data: { userId: tombstone.id },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.emailVerificationToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.emailChangeToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: now },
      });
      await tx.shareLink.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });
      await tx.file.updateMany({
        where: { userId },
        data: { status: "TRASHED", deletedAt: now },
      });
      await tx.folder.updateMany({
        where: { userId, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          status: USER_STATUS.DELETED,
          deletedAt: now,
          authVersion: { increment: 1 },
        },
      });
    });
  },

  /**
   * Stores a validated avatar through StorageService (PRD §5.4). The storage
   * key stays server-side; only `hasAvatar` is returned. Avatars are not File
   * rows and do not count toward `storageUsedBytes` (PRD §7.1 invariant).
   */
  async uploadAvatar(
    userId: string,
    tempPath: string,
    originalName: string,
  ): Promise<ProfileDto> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const info = await stat(tempPath);
    if (info.size === 0) {
      throw AppError.badRequest("The avatar file is empty", {
        avatar: "Choose a JPEG, PNG or WebP image",
      });
    }
    if (info.size > AVATAR_MAX_SIZE_BYTES) {
      throw AppError.fileTooLarge("An avatar must be 2 MB or smaller");
    }

    const validated = await validateAvatarFile(tempPath, originalName);
    const storageKey = `avatars/${userId}/${randomUUID()}.${validated.extension}`;

    await storageService.put(storageKey, createReadStream(tempPath), {
      contentType: validated.mimeType,
    });

    let profile: Profile;
    let previousKey: string | null = null;
    try {
      profile = await prisma.$transaction(async (tx) => {
        const existing = await tx.profile.findUnique({ where: { userId } });
        previousKey = existing?.avatarStorageKey ?? null;
        return tx.profile.upsert({
          where: { userId },
          create: { userId, avatarStorageKey: storageKey },
          update: { avatarStorageKey: storageKey },
        });
      });
    } catch (error) {
      await storageService.delete(storageKey).catch((deleteError: unknown) => {
        logger.error({ err: deleteError, userId }, "Could not remove new avatar after failure");
      });
      throw error;
    }

    if (previousKey !== null) {
      await storageService.delete(previousKey).catch((error: unknown) => {
        logger.error({ err: error, userId }, "Could not remove previous avatar");
      });
    }

    return toProfileDto(user, profile.bio ?? null, profile.avatarStorageKey);
  },

  /** Removes the avatar. Idempotent when no avatar exists. */
  async removeAvatar(userId: string): Promise<ProfileDto> {
    const user = await userRepository.findById(userId);
    if (user === null) {
      throw AppError.unauthenticated("Your session expired. Log in again.");
    }

    const profile = await prisma.profile.findUnique({ where: { userId } });
    const previousKey = profile?.avatarStorageKey ?? null;

    let nextProfile = profile;
    if (previousKey !== null) {
      nextProfile = await prisma.profile.update({
        where: { userId },
        data: { avatarStorageKey: null },
      });
      await storageService.delete(previousKey).catch((error: unknown) => {
        logger.error({ err: error, userId }, "Could not remove avatar object");
      });
    }

    return toProfileDto(user, nextProfile?.bio ?? null, null);
  },

  /** Streams the caller's own avatar; the storage key is never exposed. */
  async getAvatar(userId: string): Promise<AvatarStream> {
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const storageKey = profile?.avatarStorageKey ?? null;
    if (storageKey === null) {
      throw AppError.notFound("Avatar not found");
    }

    const stored = await storageService.stat(storageKey);
    if (!stored.exists) {
      logger.error({ userId }, "Avatar row exists but the storage object is missing");
      throw AppError.notFound("Avatar not found");
    }

    const mimeType = avatarMimeTypeForKey(storageKey);
    if (mimeType === null) {
      logger.error({ userId }, "Stored avatar has an unexpected key extension");
      throw AppError.notFound("Avatar not found");
    }

    const object = await storageService.get(storageKey);
    return { stream: object.stream, size: stored.size, mimeType };
  },

  /** Revokes one session. Another user's session id returns 404. */
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await tokenRepository.findRefreshTokenForUser(sessionId, userId);
    if (session === null) {
      throw AppError.notFound("Session not found");
    }

    if (session.revokedAt === null) {
      await tokenRepository.revokeRefreshToken(session.id);
    }
  },
};
