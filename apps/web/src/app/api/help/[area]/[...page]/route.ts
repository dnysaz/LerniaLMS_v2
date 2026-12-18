import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

// Help articles are read from src/help-docs on every request, so editing
// a .md file needs no rebuild. The folder is never served as a static
// file. A signed-in session is required. The token is checked in two
// ways: first locally with the shared JWT_SECRET when the web server
// has it, then by asking the API (GET /auth/me) with the same token.
// The API check is the fallback that keeps help working when the web
// server has no (or a different) JWT_SECRET.
export const dynamic = "force-dynamic";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

const AREAS = ["app", "teacher", "student", "sys-admin", "notifications"] as const;
const LOCALES = ["id", "en"] as const;

type Area = (typeof AREAS)[number];
type Locale = (typeof LOCALES)[number];

function isArea(value: string): value is Area {
  return (AREAS as readonly string[]).includes(value);
}

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

function safePage(page: string[]): string | null {
  if (page.length !== 1) return null;
  const name = page[0] ?? "";
  // Article names are plain slugs like "overview" or "school-site".
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return null;
  return name;
}

function base64UrlDecode(segment: string): Buffer | null {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) return null;
  try {
    return Buffer.from(segment, "base64url");
  } catch {
    return null;
  }
}

/**
 * Verify an HS256 access token with the shared JWT_SECRET.
 * Mirrors the API's JwtStrategy: signature and expiry are checked,
 * and the payload must carry a subject and role.
 */
function hasVerifiedLocalSignature(authHeader: string): boolean {
  const secret = process.env.JWT_SECRET;
  if (!secret) return false;

  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) return false;

  const [headerPart, payloadPart, signaturePart] = match[1]!.split(".");
  if (!headerPart || !payloadPart || !signaturePart) return false;

  const headerBuffer = base64UrlDecode(headerPart);
  const payloadBuffer = base64UrlDecode(payloadPart);
  const signatureBuffer = base64UrlDecode(signaturePart);
  if (!headerBuffer || !payloadBuffer || !signatureBuffer) return false;

  let header: { alg?: unknown };
  let payload: { sub?: unknown; role?: unknown; exp?: unknown; schoolId?: unknown };
  try {
    header = JSON.parse(headerBuffer.toString("utf8")) as typeof header;
    payload = JSON.parse(payloadBuffer.toString("utf8")) as typeof payload;
  } catch {
    return false;
  }
  if (header.alg !== "HS256") return false;
  if (typeof payload.sub !== "string" || !payload.sub) return false;
  if (typeof payload.role !== "string" || !payload.role) return false;
  if (payload.schoolId !== undefined && payload.schoolId !== null && typeof payload.schoolId !== "string") {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();
  if (expected.length !== signatureBuffer.length) return false;
  if (!timingSafeEqual(expected, signatureBuffer)) return false;

  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return false;
  if (payload.exp * 1000 <= Date.now()) return false;

  return true;
}

/**
 * Resolve the school portal slug for this request. The middleware puts it in
 * a cookie on subdomain pages and excludes /api from its matcher, so the
 * cookie is the reliable source here.
 */
function requestSchoolSlug(request: Request): string | null {
  const fromHeader = request.headers.get("x-school-slug");
  const cookieMatch = /(?:^|;\s*)school_slug=([^;]+)/.exec(
    request.headers.get("cookie") ?? "",
  );
  const raw = fromHeader || cookieMatch?.[1];
  if (!raw) return null;
  try {
    const slug = decodeURIComponent(raw).trim().toLowerCase();
    return slug || null;
  } catch {
    return null;
  }
}

/**
 * Ask the API whether this access token belongs to a signed-in,
 * non-suspended user. Uses the same guard as every dashboard page
 * (GET /auth/me), so the answer matches the rest of the app.
 *
 * Teacher/student tokens require `x-school-slug`: TenantGuard rejects them
 * without it, so the help modal failed only on school subdomains.
 */
async function tokenAcceptedByApi(
  authHeader: string,
  schoolSlug: string | null,
): Promise<boolean> {
  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) return false;
  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${match[1]!}`,
      Accept: "application/json",
    };
    if (schoolSlug) headers["x-school-slug"] = schoolSlug;
    const res = await fetch(`${API_URL}/auth/me`, {
      headers,
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function hasValidAccessToken(
  authHeader: string,
  schoolSlug: string | null,
): Promise<boolean> {
  if (hasVerifiedLocalSignature(authHeader)) return true;
  return tokenAcceptedByApi(authHeader, schoolSlug);
}

async function readArticle(locale: Locale, area: Area, page: string): Promise<string | null> {
  const file = path.join(process.cwd(), "src", "help-docs", locale, area, `${page}.md`);
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ area: string; page: string[] }> },
) {
  const schoolSlug = requestSchoolSlug(request);
  if (!(await hasValidAccessToken(request.headers.get("authorization") ?? "", schoolSlug))) {
    return NextResponse.json({ message: "Sign in required." }, { status: 401 });
  }

  const { area, page } = await context.params;
  if (!isArea(area)) {
    return NextResponse.json({ message: "Help area not found." }, { status: 404 });
  }
  const pageName = safePage(page);
  if (!pageName) {
    return NextResponse.json({ message: "Help page not found." }, { status: 404 });
  }

  const requested = new URL(request.url).searchParams.get("locale");
  const locale: Locale = requested && isLocale(requested) ? requested : "en";

  const markdown =
    (await readArticle(locale, area, pageName)) ??
    (locale === "en" ? null : await readArticle("en", area, pageName));

  if (markdown === null) {
    return NextResponse.json({ message: "No guide for this page yet." }, { status: 404 });
  }

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
