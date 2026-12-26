import type { ApiSuccess, LoginInput, RegisterInput } from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { authService } from "../services/auth/auth.service";
import { userService } from "../services/user/user.service";
import { readCookie } from "../utils/cookie-parser";
import {
  clearAccessCookie,
  clearCsrfCookie,
  clearRefreshCookie,
  CSRF_COOKIE,
  REFRESH_COOKIE,
  setAccessCookie,
  setCsrfCookie,
  setRefreshCookie,
} from "../utils/cookies";
import { createCsrfToken } from "../utils/token";

export const authController = {
  /** Issues a CSRF cookie so the client can call state-changing endpoints. */
  csrf(req: Request, res: Response): void {
    let token = readCookie(req, CSRF_COOKIE);
    if (token === null) {
      token = createCsrfToken();
    }
    setCsrfCookie(res, token);

    const body: ApiSuccess<{ csrfToken: string }> = {
      success: true,
      message: "CSRF token issued",
      data: { csrfToken: token },
    };
    res.status(200).json(body);
  },

  async register(req: Request, res: Response): Promise<void> {
    await authService.register(req.body as RegisterInput);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Check your email to confirm your account",
      data: null,
    };
    res.status(201).json(body);
  },

  async verifyEmail(req: Request, res: Response): Promise<void> {
    const { token } = req.body as { token: string };
    await authService.verifyEmail(token);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Email confirmed. You can now log in.",
      data: null,
    };
    res.status(200).json(body);
  },

  async login(req: Request, res: Response): Promise<void> {
    const session = await authService.login(req.body as LoginInput, req.ip);

    setAccessCookie(res, session.accessToken);
    setRefreshCookie(res, session.refreshToken);
    setCsrfCookie(res, createCsrfToken());

    const profile = await userService.getProfile(session.user.id);

    const body: ApiSuccess<typeof profile> = {
      success: true,
      message: "Logged in",
      data: profile,
    };
    res.status(200).json(body);
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const rawToken = readCookie(req, REFRESH_COOKIE);
    const session = await authService.refresh(rawToken);

    setAccessCookie(res, session.accessToken);
    setRefreshCookie(res, session.refreshToken);

    const profile = await userService.getProfile(session.user.id);

    const body: ApiSuccess<typeof profile> = {
      success: true,
      message: "Session refreshed",
      data: profile,
    };
    res.status(200).json(body);
  },

  async logout(req: Request, res: Response): Promise<void> {
    await authService.logout(readCookie(req, REFRESH_COOKIE));

    clearAccessCookie(res);
    clearRefreshCookie(res);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Logged out",
      data: null,
    };
    res.status(200).json(body);
  },

  async logoutAll(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    await authService.logoutAll(user.id);

    clearAccessCookie(res);
    clearRefreshCookie(res);
    clearCsrfCookie(res);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Signed out of all devices",
      data: null,
    };
    res.status(200).json(body);
  },

  /** Returns the current user, or 401 when there is no valid session. */
  async me(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const profile = await userService.getProfile(user.id);

    const body: ApiSuccess<typeof profile> = {
      success: true,
      message: "Current user",
      data: profile,
    };
    res.status(200).json(body);
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    const { email } = req.body as { email: string };
    await authService.requestPasswordReset(email);

    // Same response whether or not the address exists (PRD §5.3).
    const body: ApiSuccess<null> = {
      success: true,
      message: "If that email is registered, a reset link has been sent.",
      data: null,
    };
    res.status(200).json(body);
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    const { token, password } = req.body as { token: string; password: string };
    await authService.resetPassword(token, password);

    const body: ApiSuccess<null> = {
      success: true,
      message: "Password updated. Log in with your new password.",
      data: null,
    };
    res.status(200).json(body);
  },

};
