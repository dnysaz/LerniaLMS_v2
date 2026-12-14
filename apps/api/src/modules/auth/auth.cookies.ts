import type { CookieOptions, Response } from "express";

/**
 * Refresh cookies are split by surface so one browser can stay signed in
 * as an admin on the main site and as a teacher/student on a school
 * subdomain at the same time. Cookies are scoped to the API host, which
 * is shared by every web origin, so a single cookie name would let a
 * login on one surface overwrite (and revoke) the session of the other.
 *
 * The main-site name keeps the legacy value so existing admin sessions
 * survive the split; school portals use their own cookie.
 */
export const REFRESH_COOKIE_NAME = "lernia_refresh";
export const REFRESH_COOKIE_NAME_PORTAL = "lernia_refresh_portal";

const COOKIE_PATH = "/v1/auth";

export function refreshCookieName(schoolSlug?: string | null): string {
  return schoolSlug ? REFRESH_COOKIE_NAME_PORTAL : REFRESH_COOKIE_NAME;
}

export function readRefreshCookie(
  cookies: Record<string, unknown> | undefined,
  schoolSlug?: string | null,
): string | undefined {
  const value = cookies?.[refreshCookieName(schoolSlug)];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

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
  schoolSlug?: string | null,
): void {
  response.cookie(refreshCookieName(schoolSlug), token, {
    ...baseOptions(),
    maxAge: maxAgeMs,
  });
}

export function clearRefreshCookie(
  response: Response,
  schoolSlug?: string | null,
): void {
  response.clearCookie(refreshCookieName(schoolSlug), baseOptions());
}
