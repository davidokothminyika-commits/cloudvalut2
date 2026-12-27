import {
  type ApiSuccess,
  type CreateShareInput,
  type CreateShareResult,
  type ListSharesQuery,
  type SharedFileDto,
  type ShareLinkDto,
  type VerifySharePasswordInput,
} from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { shareService } from "../services/shares/share.service";
import { AppError } from "../utils/app-error";
import { SHARE_SESSION_COOKIE, setShareSessionCookie } from "../utils/cookies";

function tokenFrom(req: Request): string {
  const t = req.params.token;
  if (typeof t !== "string" || t.length === 0) {
    throw AppError.badRequest("Invalid share token");
  }
  return t;
}

function idFrom(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) {
    throw AppError.badRequest("Invalid share id");
  }
  return id;
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (typeof header !== "string") return undefined;
  const match = new RegExp(`(?:^|; )${name}=([^;]*)`).exec(header);
  return match ? decodeURIComponent(match[1]!) : undefined;
}

export const shareController = {
  async create(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as CreateShareInput;
    const result = await shareService.createShare(user.id, input);
    const body: ApiSuccess<CreateShareResult> = {
      success: true,
      message: "Share link created",
      data: result,
    };
    res.status(201).json(body);
  },

  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as ListSharesQuery;
    const result = await shareService.listShares(user.id, query);
    const body: ApiSuccess<ShareLinkDto[]> = {
      success: true,
      message: "Share links",
      data: result.shareLinks,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async revoke(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const link = await shareService.revokeShare(user.id, idFrom(req));
    const body: ApiSuccess<ShareLinkDto> = {
      success: true,
      message: "Share link revoked",
      data: link,
    };
    res.status(200).json(body);
  },

  async publicView(req: Request, res: Response): Promise<void> {
    const token = tokenFrom(req);
    const sessionToken = readCookie(req, SHARE_SESSION_COOKIE);
    const result = await shareService.getPublicShare(
      token,
      sessionToken,
      req.ip,
      req.headers["user-agent"],
    );
    const body: ApiSuccess<SharedFileDto> = {
      success: true,
      message: "Shared file",
      data: result,
    };
    res.status(200).json(body);
  },

  async verifyPassword(req: Request, res: Response): Promise<void> {
    const token = tokenFrom(req);
    const input = req.body as VerifySharePasswordInput;
    const result = await shareService.verifyPassword(token, input.password, req.ip);
    setShareSessionCookie(res, result.sessionToken);
    const body: ApiSuccess<{ verified: boolean }> = {
      success: true,
      message: "Password verified",
      data: { verified: true },
    };
    res.status(200).json(body);
  },

  async download(req: Request, res: Response, next: (err?: unknown) => void): Promise<void> {
    const token = tokenFrom(req);
    const sessionToken = readCookie(req, SHARE_SESSION_COOKIE);
    const result = await shareService.downloadSharedFile(
      token,
      sessionToken,
      req.ip,
      req.headers["user-agent"],
    );

    const { storageService } = await import("../services/storage");
    const stored = await storageService.stat(result.file.storageKey);
    if (!stored.exists) {
      throw AppError.notFound("File not found");
    }
    const { stream } = await storageService.get(result.file.storageKey);

    res.status(200);
    res.set({
      "Content-Type": result.file.mimeType,
      "Content-Length": String(stored.size),
      "Content-Disposition": `attachment; filename="${result.file.originalName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    });
    stream.on("error", (error) => {
      if (!res.headersSent) next(error);
      else res.destroy(error as Error);
    });
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  },
};