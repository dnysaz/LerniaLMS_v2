import { NextResponse, type NextRequest } from "next/server";

const BASE_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).toLowerCase();

const MAIN_HOSTS = new Set(["", "www", "api", "app"]);

// Tenant areas that are allowed on a school subdomain.
const TENANT_ALLOWED_PREFIXES = ["/teacher", "/student"];

// Account pages a school subdomain needs: teachers and students sign in
// from the school site, and need the password reset pages too. Without
// this, /login bounced straight back to the school home page.
const TENANT_AUTH_PATHS = new Set([
  "/login",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
]);

// Main-site areas that must never be served on a school subdomain.
// Login and password pages are not listed here: see TENANT_AUTH_PATHS.
const TENANT_BLOCKED_PREFIXES = [
  "/app",
  "/sys-admin",
  "/register",
  "/custom-pricing",
];

function getSubdomain(host: string): string | null {
  const normalized = (host.split(":")[0] ?? "").toLowerCase();
  if (normalized === BASE_DOMAIN) {
    return null;
  }
  const suffix = `.${BASE_DOMAIN}`;
  if (!normalized.endsWith(suffix)) {
    return null;
  }
  const label = normalized.slice(0, -suffix.length);
  if (!label || MAIN_HOSTS.has(label)) {
    return null;
  }
  // Only the first label is the school slug (e.g. smp2.lernialms.com).
  return label.split(".")[0] || null;
}

/**
 * RSC payloads are rendered per request (locale cookie, session), so they must
 * never be reused from the browser cache. Otherwise `router.refresh()` after a
 * language switch receives the payload of the previous locale and the page
 * stays in the old language.
 */
function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export function middleware(request: NextRequest) {
  const isRscRequest =
    request.headers.get("rsc") === "1" ||
    request.nextUrl.searchParams.has("_rsc");

  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";
  const slug = getSubdomain(host);
  // `/login/` must be treated like `/login`.
  const pathname = request.nextUrl.pathname.replace(/\/+$/, "") || "/";

  if (!slug) {
    // Main site (apex / www / app) must never serve teacher or student
    // areas: those roles sign in only on their school subdomain. Without
    // this block, /teacher on the main domain rendered for anyone holding
    // a still-valid teacher session. Non-main hosts (localhost, previews)
    // are left alone so local development keeps working.
    const normalizedHost = (host.split(":")[0] ?? "").toLowerCase();
    const isMainHost =
      normalizedHost === BASE_DOMAIN ||
      normalizedHost === `www.${BASE_DOMAIN}` ||
      normalizedHost === `app.${BASE_DOMAIN}`;
    const isTenantArea = TENANT_ALLOWED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
    if (isMainHost && isTenantArea) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    const response = NextResponse.next();
    return isRscRequest ? noStore(response) : response;
  }

  const isAllowed =
    TENANT_AUTH_PATHS.has(pathname) ||
    TENANT_ALLOWED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

  if (!isAllowed) {
    const blocked = TENANT_BLOCKED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
    if (blocked || pathname !== "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-school-slug", slug);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.cookies.set("school_slug", slug, {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return isRscRequest ? noStore(response) : response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};