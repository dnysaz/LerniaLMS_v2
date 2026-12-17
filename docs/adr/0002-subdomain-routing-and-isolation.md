# ADR 0002 — Subdomain routing and tenant isolation

- **Status:** Accepted
- **Date:** 2026-12-17
- **Supersedes:** [ADR 0001](0001-routing-and-isolation.md)
- **Context:** The implementation moved to per-school subdomains. ADR 0001 still
  described a single-domain model, which can mislead setup of DNS, cookies,
  CORS, and proxy headers.

## Decision

1. **Per-school subdomains are used.** The main domain
   (`lernialms.com`, `www`, `app`) serves marketing, `/login`, `/app`
   (school admin), and `/sys-admin` (platform superadmin). Each school also
   has `<school-slug>.lernialms.com`, which serves its public landing page and
   the `/teacher` and `/student` portals.
2. **Login surface follows the role:**
   - Main site: only `ADMIN` and `SUPERADMIN` may sign in.
   - School subdomain: only `TEACHER` and `STUDENT` of that school may sign in.
   - A teacher/student login on the main site returns guidance with the school
     portal URL and issues no session.
   - `GET /v1/auth/refresh` applies the same surface rule.
3. **Request routing:**
   - `apps/web/src/middleware.ts` reads the subdomain from `Host` /
     `X-Forwarded-Host` against `NEXT_PUBLIC_BASE_DOMAIN`, sets the
     `x-school-slug` request header and `school_slug` cookie, and blocks
     main-site paths (`/app`, `/sys-admin`, `/register`, `/custom-pricing`)
     on school subdomains. It blocks `/teacher` and `/student` on the main
     host.
   - Private areas are guarded in the UI by `AreaGuard` in each layout:
     `/app` -> `ADMIN`, `/sys-admin` -> `SUPERADMIN`, `/teacher` -> `TEACHER`,
     `/student` -> `STUDENT`. The API keeps its own RBAC checks.
4. **Tenant isolation uses `schoolId` on school-owned rows, plus tenant
   matching:** the frontend sends `x-school-slug`, and
   `apps/api/src/common/guards/tenant.guard.ts` rejects a request whose slug
   does not match the authenticated user's school (`SUPERADMIN` excepted).
5. **Stateless authentication is unchanged:** a JWT access token in memory and
   an HttpOnly refresh token cookie. Refresh tokens are hashed, rotated, and
   reuse revokes all sessions of that user.
6. **Deployment** must use a wildcard DNS record and a wildcard reverse-proxy
   server name for `*.lernialms.com`, pass the original `Host` header, and
   allow the main site plus wildcard subdomain in CORS. See
   `docs/ops/subdomain-deploy.md`.

## Consequences

- Every new query **must** filter by `schoolId` (except `SUPERADMIN`). A
  missing filter is a cross-school data leak.
- `School.slug` is now part of routing and authentication, not only branding.
  It must stay unique and must not collide with reserved host labels.
- Cookies on the main site and on school subdomains are separate browser
  scopes. A browser can hold an admin session on the main site and a
  teacher/student session on one portal at the same time.
- `User.email` is still globally unique. The same address may own several
  accounts only when the roles differ (for example an admin on the main site
  and a teacher on a portal); login selects the account by surface and role.
- CORS, CSRF, and proxy settings must be tested on both the main domain and a
  school subdomain.
- `app.set("trust proxy", 1)` is only correct behind a single reverse proxy.
  `docs/ops/subdomain-deploy.md` overwrites `X-Forwarded-For` with the real
  client address.
