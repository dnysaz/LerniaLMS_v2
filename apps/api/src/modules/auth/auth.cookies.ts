import type { CookieOptions, Response } from "express";

export const REFRESH_COOKIE_NAME = "lernia_refresh";

const COOKIE_PATH = "/v1/auth";

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: COOKIE_PATH,
  };
}

export function setRefreshCookie(
  response: Response,
  token: string,
  maxAgeMs: number,
): void {
  response.cookie(REFRESH_COOKIE_NAME, token, {
    ...baseOptions(),
    maxAge: maxAgeMs,
  });
}

export function clearRefreshCookie(response: Response): void {
  response.clearCookie(REFRESH_COOKIE_NAME, baseOptions());
}
