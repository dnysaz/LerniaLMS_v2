import { randomBytes, timingSafeEqual } from "node:crypto";

import type { CookieOptions } from "express";

export const CSRF_COOKIE_NAME = "lernia_csrf";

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

export function csrfCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}
