import { randomBytes, timingSafeEqual } from "node:crypto";

import type { CookieOptions } from "express";

/**
 * CSRF cookies are split by surface, like the refresh cookies: the main
 * site and each school portal keep their own cookie (same API host, so
 * one shared cookie would let a tab on one surface overwrite the token
 * of the other). The legacy name stays for the main site so existing
 * admin sessions survive.
 */
export const CSRF_COOKIE_NAME = "lernia_csrf";
export const CSRF_COOKIE_NAME_PORTAL = "lernia_csrf_portal";

/** A CSRF token is 32 random bytes encoded as base64url (43 chars). */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function createCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isCsrfToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

/**
 * Double-submit cookie check: the token in the cookie must match the token in
 * the X-CSRF-Token header. The cookie is HttpOnly, so a cross-site attacker
 * cannot read it and forge a matching header.
 */
export function csrfTokensMatch(
  cookieToken: unknown,
  headerToken: unknown,
): boolean {
  if (!isCsrfToken(cookieToken) || !isCsrfToken(headerToken)) {
    return false;
  }

  const left = Buffer.from(cookieToken);
  const right = Buffer.from(headerToken);

  return left.length === right.length && timingSafeEqual(left, right);
}

export function csrfCookieName(schoolSlug?: string | null): string {
  return schoolSlug ? CSRF_COOKIE_NAME_PORTAL : CSRF_COOKIE_NAME;
}

/** The school slug asserted by the web app, if any (untrusted, surface only). */
export function schoolSlugFromRequest(request: {
  headers: Record<string, unknown>;
}): string | null {
  const raw = request.headers["x-school-slug"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") {
    return null;
  }
  const slug = value.trim().toLowerCase();
  return slug.length > 0 ? slug : null;
}

export function csrfCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}
