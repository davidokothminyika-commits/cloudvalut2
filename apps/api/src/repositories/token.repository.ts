import type {
  EmailChangeToken,
  EmailVerificationToken,
  PasswordResetToken,
  RefreshToken,
} from "@prisma/client";

import { prisma } from "../config/prisma";

/** Database access for refresh, verification and reset tokens. */
export const tokenRepository = {
  createRefreshToken(data: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    return prisma.refreshToken.create({ data });
  },

  findRefreshTokenByHash(tokenHash: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findUnique({ where: { tokenHash } });
  },

  findRefreshTokenById(id: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findUnique({ where: { id } });
  },

  revokeRefreshToken(id: string): Promise<RefreshToken> {
    return prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  },

  /** Revokes every live token in a rotation family (reuse detection). */
  async revokeFamily(familyId: string): Promise<number> {
    const result = await prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count;
  },

  async revokeAllForUser(userId: string): Promise<number> {
    const result = await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count;
  },

  listActiveSessions(userId: string): Promise<RefreshToken[]> {
    return prisma.refreshToken.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  findRefreshTokenForUser(id: string, userId: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findFirst({ where: { id, userId } });
  },

  createEmailToken(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<EmailVerificationToken> {
    return prisma.emailVerificationToken.create({ data });
  },

  /**
   * Consumes a verification token with a single conditional update so two
   * concurrent requests cannot both succeed (single use).
   */
  async consumeEmailToken(tokenHash: string): Promise<string | null> {
    const now = new Date();
    const result = await prisma.emailVerificationToken.updateMany({
      where: { tokenHash, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });

    if (result.count === 0) {
      return null;
    }

    const token = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });

    return token?.userId ?? null;
  },

  async invalidateEmailTokens(userId: string): Promise<void> {
    await prisma.emailVerificationToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  },

  createPasswordResetToken(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetToken> {
    return prisma.passwordResetToken.create({ data });
  },

  async consumePasswordResetToken(tokenHash: string): Promise<string | null> {
    const now = new Date();
    const result = await prisma.passwordResetToken.updateMany({
      where: { tokenHash, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });

    if (result.count === 0) {
      return null;
    }

    const token = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });

    return token?.userId ?? null;
  },

  async invalidatePasswordResetTokens(userId: string): Promise<void> {
    await prisma.passwordResetToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  },

  createEmailChangeToken(data: {
    userId: string;
    newEmail: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<EmailChangeToken> {
    return prisma.emailChangeToken.create({ data });
  },

  /** Single-use consumption scoped to the requesting user (PRD §5.4). */
  async consumeEmailChangeToken(
    tokenHash: string,
    userId: string,
  ): Promise<{ newEmail: string } | null> {
    const now = new Date();
    const result = await prisma.emailChangeToken.updateMany({
      where: { tokenHash, userId, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });

    if (result.count === 0) {
      return null;
    }

    const token = await prisma.emailChangeToken.findUnique({
      where: { tokenHash },
      select: { newEmail: true },
    });

    return token;
  },

  async invalidateEmailChangeTokens(userId: string): Promise<void> {
    await prisma.emailChangeToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  },
};
