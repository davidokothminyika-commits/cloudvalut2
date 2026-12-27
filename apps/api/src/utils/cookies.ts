import { REFRESH_COOKIE_PATH } from "@cloudvault/shared";
import type { Response } from "express";

import { env } from "../config/env";
import { durationToMs } from "./duration";

export const ACCESS_COOKIE = "cv_access";
export const REFRESH_COOKIE = "cv_refresh";
export const CSRF_COOKIE = "cv_csrf";
export const CSRF_HEADER = "x-csrf-token";

const accessMaxAgeMs = durationToMs(env.ACCESS_TOKEN_EXPIRES_IN);
const refreshMaxAgeMs = durationToMs(env.REFRESH_TOKEN_EXPIRES_IN);

/** Access cookie policy (PRD §5.2, ADR 0003). */
export function setAccessCookie(res: Response, token: string): void {
  res.cookie(ACCESS_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: accessMaxAgeMs,
  });
}

/** Refresh cookie is scoped to the auth routes that consume it. */
export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: env.cookieSecure,
    path: REFRESH_COOKIE_PATH,
    maxAge: refreshMaxAgeMs,
  });
}

/** CSRF cookie must be readable by the frontend to echo it in a header. */
export function setCsrfCookie(res: Response, token: string): void {
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: "strict",
    secure: env.cookieSecure,
    path: "/",
    maxAge: refreshMaxAgeMs,
  });
}

export function clearAccessCookie(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { path: "/", secure: env.cookieSecure });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, {
    path: REFRESH_COOKIE_PATH,
    secure: env.cookieSecure,
  });
}

export function clearCsrfCookie(res: Response): void {
  res.clearCookie(CSRF_COOKIE, { path: "/", secure: env.cookieSecure });
}

export const SHARE_SESSION_COOKIE = "cv_share_session";

export function setShareSessionCookie(res: Response, token: string): void {
  res.cookie(SHARE_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: 15 * 60 * 1000,
  });
}

export function clearShareSessionCookie(res: Response): void {
  res.clearCookie(SHARE_SESSION_COOKIE, { path: "/", secure: env.cookieSecure });
}
