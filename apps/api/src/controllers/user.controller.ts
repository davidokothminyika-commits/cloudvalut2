import type { ApiSuccess } from "@cloudvault/shared";
import type { NextFunction, Request, Response } from "express";

import { logger } from "../config/logger";
import { requireUser } from "../middleware/authenticate";
import {
  userService,
  type ProfileDto,
  type SessionDto,
} from "../services/user/user.service";
import { contentDisposition } from "../utils/content-disposition";
import { AppError } from "../utils/app-error";
import { clearAccessCookie, clearRefreshCookie } from "../utils/cookies";

export const userController = {
  async getMe(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const profile = await userService.getProfile(user.id);

    const body: ApiSuccess<ProfileDto> = {
      success: true,
      message: "Profile",
      data: profile,
    };
    res.status(200).json(body);
  },

  async updateMe(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const profile = await userService.updateProfile(user.id, req.body as never);

    const body: ApiSuccess<ProfileDto> = {
      success: true,
      message: "Profile updated",
      data: profile,
    };
    res.status(200).json(body);
  },

  async changePassword(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    await userService.changePassword(user.id, currentPassword, newPassword);

    // Every session, including this one, is now signed out (PRD §5.2).
    clearAccessCookie(res);
    clearRefreshCookie(res);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Password changed. Log in again with your new password.",
      data: null,
    };
    res.status(200).json(body);
  },

  async listSessions(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const sessions = await userService.listSessions(user.id, req.sessionId);

    const body: ApiSuccess<SessionDto[]> = {
      success: true,
      message: "Active sessions",
      data: sessions,
    };
    res.status(200).json(body);
  },

  async requestEmailChange(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const { newEmail } = req.body as { newEmail: string };

    await userService.requestEmailChange(user.id, newEmail);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Check your new email address to confirm the change",
      data: null,
    };
    res.status(200).json(body);
  },

  async confirmEmailChange(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const { token } = req.body as { token: string };

    const profile = await userService.confirmEmailChange(user.id, token);

    const body: ApiSuccess<ProfileDto> = {
      success: true,
      message: "Email address updated",
      data: profile,
    };
    res.status(200).json(body);
  },

  async deleteAccount(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const { password, confirmUsername } = req.body as {
      password: string;
      confirmUsername: string;
    };

    await userService.deleteAccount(user.id, password, confirmUsername);

    clearAccessCookie(res);
    clearRefreshCookie(res);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Your account has been deleted",
      data: null,
    };
    res.status(200).json(body);
  },

  async uploadAvatar(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    if (req.file === undefined) {
      throw AppError.badRequest("Choose an image to upload", {
        avatar: "Send a JPEG, PNG or WebP image in the avatar field",
      });
    }

    const profile = await userService.uploadAvatar(
      user.id,
      req.file.path,
      req.file.originalname,
    );

    const body: ApiSuccess<ProfileDto> = {
      success: true,
      message: "Profile picture updated",
      data: profile,
    };
    res.status(200).json(body);
  },

  async getAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    const user = requireUser(req);
    const avatar = await userService.getAvatar(user.id);

    const extension =
      avatar.mimeType === "image/png" ? "png" : avatar.mimeType === "image/webp" ? "webp" : "jpg";

    res.status(200);
    res.set({
      "Content-Type": avatar.mimeType,
      "Content-Length": String(avatar.size),
      "Content-Disposition": contentDisposition("inline", `avatar.${extension}`),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    });

    avatar.stream.on("error", (error) => {
      logger.error({ err: error, userId: user.id }, "Avatar stream failed");
      if (!res.headersSent) {
        next(error);
      } else {
        res.destroy(error);
      }
    });
    res.on("close", () => {
      avatar.stream.destroy();
    });
    avatar.stream.pipe(res);
  },

  async removeAvatar(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const profile = await userService.removeAvatar(user.id);

    const body: ApiSuccess<ProfileDto> = {
      success: true,
      message: "Profile picture removed",
      data: profile,
    };
    res.status(200).json(body);
  },

  async revokeSession(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const sessionId = req.params.id;
    if (typeof sessionId !== "string") {
      throw new Error("Route parameter id is required");
    }

    await userService.revokeSession(user.id, sessionId);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Session signed out",
      data: null,
    };
    res.status(200).json(body);
  },
};
