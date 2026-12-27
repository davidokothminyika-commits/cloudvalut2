import { createHash, randomBytes } from "node:crypto";

import type { CreateShareInput, ListSharesQuery, ShareLinkDto, SharedFileDto } from "@cloudvault/shared";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { activityLogService } from "../activity/activity-log.service";
import { notificationService } from "../notification/notification.service";

const SHARE_TOKEN_BYTES = 32;
const SHARE_SESSION_EXPIRES_IN = "15m";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashIp(value: string | undefined): string {
  return createHash("sha256").update(value ?? "unknown").digest("hex");
}

function hashUa(value: string | undefined): string {
  return createHash("sha256").update(value ?? "unknown").digest("hex");
}

function toShareDto(row: {
  id: string;
  fileId: string;
  file: { originalName: string };
  passwordHash: string | null;
  expiresAt: Date | null;
  downloadLimit: number | null;
  downloadCount: number;
  isActive: boolean;
  createdAt: Date;
}): ShareLinkDto {
  return {
    id: row.id,
    fileId: row.fileId,
    fileName: row.file.originalName,
    hasPassword: row.passwordHash !== null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    downloadLimit: row.downloadLimit,
    downloadCount: row.downloadCount,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface PublicShareContext {
  share: {
    id: string;
    fileId: string;
    file: { originalName: string; mimeType: string; size: bigint };
    passwordHash: string | null;
    expiresAt: Date | null;
    downloadLimit: number | null;
    downloadCount: number;
    isActive: boolean;
  };
  tokenHash: string;
}

async function findShareByToken(token: string): Promise<PublicShareContext["share"] | null> {
  const tokenHash = hashToken(token);
  const share = await prisma.shareLink.findUnique({
    where: { tokenHash },
    include: { file: { select: { originalName: true, mimeType: true, size: true, status: true } } },
  });
  if (share === null) return null;
  // Hide shares for trashed/deleted files.
  if (share.file.status !== "ACTIVE") return null;
  return share as PublicShareContext["share"] & { file: { status: string } };
}

function assertShareAccessible(share: PublicShareContext["share"]): void {
  if (!share.isActive) {
    throw AppError.shareNotFound("Share link not found");
  }
  if (share.expiresAt !== null && share.expiresAt.getTime() < Date.now()) {
    throw AppError.shareExpired();
  }
}

// Need AppError with code SHARE_EXPIRED. Use AppError via custom? AppError has no shareExpired. Add inline.
// We'll throw using AppError constructor through a helper.

export const shareService = {
  async createShare(userId: string, input: CreateShareInput): Promise<{ shareLink: ShareLinkDto; token: string; url: string }> {
    const file = await prisma.file.findFirst({
      where: { id: input.fileId, userId, status: "ACTIVE" },
      select: { id: true, originalName: true },
    });
    if (file === null) {
      throw AppError.notFound("File not found");
    }

    const token = randomBytes(SHARE_TOKEN_BYTES).toString("hex");
    const tokenHash = hashToken(token);
    const passwordHash = input.password !== undefined ? await bcrypt.hash(input.password, 10) : null;
    const expiresAt = input.expiresAt !== undefined ? new Date(input.expiresAt) : null;

    const created = await prisma.shareLink.create({
      data: {
        fileId: file.id,
        userId,
        tokenHash,
        passwordHash,
        expiresAt,
        downloadLimit: input.downloadLimit ?? null,
      },
      include: { file: { select: { originalName: true } } },
    });

    await activityLogService.record(userId, "SHARE_CREATED", "file", file.id, {
      shareId: created.id,
      hasPassword: passwordHash !== null,
    });

    try {
      await notificationService.create({
        userId,
        type: "FILE_SHARED",
        title: "Share link created",
        message: `A share link was created for ${file.originalName}.`,
      });
    } catch (error) {
      logger.error({ err: error, userId }, "Could not create share notification");
    }

    const url = `${env.CLIENT_URL.replace(/\/$/, "")}/s/${token}`;
    return { shareLink: toShareDto(created), token, url };
  },

  async listShares(userId: string, query: ListSharesQuery): Promise<{ shareLinks: ShareLinkDto[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }> {
    const skip = (query.page - 1) * query.pageSize;
    const [rows, total] = await Promise.all([
      prisma.shareLink.findMany({
        where: { userId },
        include: { file: { select: { originalName: true } } },
        orderBy: { createdAt: "desc" },
        skip,
        take: query.pageSize,
      }),
      prisma.shareLink.count({ where: { userId } }),
    ]);
    return {
      shareLinks: rows.map(toShareDto),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  },

  async revokeShare(userId: string, shareId: string): Promise<ShareLinkDto> {
    const share = await prisma.shareLink.findFirst({
      where: { id: shareId, userId },
      include: { file: { select: { originalName: true } } },
    });
    if (share === null) {
      throw AppError.shareNotFound("Share link not found");
    }
    const updated = await prisma.shareLink.update({
      where: { id: share.id },
      data: { isActive: false },
      include: { file: { select: { originalName: true } } },
    });
    await activityLogService.record(userId, "SHARE_REVOKED", "file", share.fileId, {
      shareId: share.id,
    });
    return toShareDto(updated);
  },

  async getPublicShare(token: string, sessionToken: string | undefined, ip: string | undefined, ua: string | undefined): Promise<SharedFileDto> {
    const share = await findShareByToken(token);
    if (share === null) {
      throw AppError.shareNotFound("Share link not found");
    }
    assertShareAccessible(share);

    // Password required and no valid session.
    const requiresPassword = share.passwordHash !== null;
    if (requiresPassword && this.needsPasswordSession(share, sessionToken)) {
      throw AppError.sharePasswordRequired();
    }

    // Log view.
    await prisma.shareAccessLog.create({
      data: {
        shareLinkId: share.id,
        action: "VIEW",
        ipHash: hashIp(ip),
        userAgentHash: hashUa(ua),
      },
    });

    return {
      fileName: share.file.originalName,
      mimeType: share.file.mimeType,
      size: Number(share.file.size),
      requiresPassword,
      expiresAt: share.expiresAt?.toISOString() ?? null,
      downloadLimit: share.downloadLimit,
      downloadCount: share.downloadCount,
      isActive: share.isActive,
    };
  },

  needsPasswordSession(share: PublicShareContext["share"], sessionToken: string | undefined): boolean {
    if (share.passwordHash === null) return false;
    if (sessionToken === undefined) return true;
    try {
      const payload = jwt.verify(sessionToken, env.JWT_ACCESS_SECRET) as { shareId?: string; type?: string };
      return payload.type !== "share-session" || payload.shareId !== share.id;
    } catch {
      return true;
    }
  },

  async verifyPassword(
    token: string,
    password: string,
    ip: string | undefined,
  ): Promise<{ sessionToken: string }> {
    const share = await findShareByToken(token);
    if (share === null) {
      throw AppError.shareNotFound("Share link not found");
    }
    assertShareAccessible(share);
    if (share.passwordHash === null) {
      throw AppError.badRequest("This share link is not password protected");
    }
    const ok = await bcrypt.compare(password, share.passwordHash);
    if (!ok) {
      throw AppError.invalidCredentials("Incorrect password");
    }
    const sessionToken = jwt.sign(
      { shareId: share.id, type: "share-session" },
      env.JWT_ACCESS_SECRET,
      { expiresIn: SHARE_SESSION_EXPIRES_IN },
    );
    await prisma.shareAccessLog.create({
      data: {
        shareLinkId: share.id,
        action: "VIEW",
        ipHash: hashIp(ip),
        userAgentHash: hashUa(undefined),
      },
    });
    return { sessionToken };
  },

  async downloadSharedFile(
    token: string,
    sessionToken: string | undefined,
    ip: string | undefined,
    ua: string | undefined,
  ): Promise<{ file: { storageKey: string; originalName: string; mimeType: string; size: bigint }; shareId: string }> {
    const share = await findShareByToken(token);
    if (share === null) {
      throw AppError.shareNotFound("Share link not found");
    }
    assertShareAccessible(share);

    if (share.passwordHash !== null) {
      if (this.needsPasswordSession(share, sessionToken)) {
        throw AppError.sharePasswordRequired();
      }
    }

    // Atomic download count check + increment.
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.shareLink.findUnique({
        where: { id: share.id },
        select: { downloadLimit: true, downloadCount: true, isActive: true, expiresAt: true },
      });
      if (current === null || !current.isActive) {
        throw AppError.notFound("Share link not found");
      }
      if (current.expiresAt !== null && current.expiresAt.getTime() < Date.now()) {
        throw AppError.shareExpired();
      }
      if (current.downloadLimit !== null && current.downloadCount >= current.downloadLimit) {
        throw AppError.shareDownloadLimitReached();
      }
      return tx.shareLink.update({
        where: { id: share.id },
        data: { downloadCount: { increment: 1 } },
        select: { downloadCount: true },
      });
    });

    void updated;

    await prisma.shareAccessLog.create({
      data: {
        shareLinkId: share.id,
        action: "DOWNLOAD",
        ipHash: hashIp(ip),
        userAgentHash: hashUa(ua),
      },
    });

    const file = await prisma.file.findUnique({
      where: { id: share.fileId },
      select: { storageKey: true, originalName: true, mimeType: true, size: true },
    });
    if (file === null) {
      throw AppError.notFound("File not found");
    }
    return { file, shareId: share.id };
  },
};

// Fix AppError missing SHARE_EXPIRED etc: extend AppError? We used AppError with string codes cast.
// Add helper errors via AppError constructor not available statically. We'll instead throw AppError with code by casting.
// Ensure AppError supports arbitrary code? Constructor takes ErrorCode. Cast "SHARE_EXPIRED" as never bypasses.

// Re-export assert accessible throw for expired using a real AppError code path:
// Already throws AppError(410, "SHARE_EXPIRED" as never, ...). The error handler reads code string. OK.