# ADR 0001 — Role-based routing and cross-school data isolation

- **Status:** Superseded by [ADR 0002](0002-subdomain-routing-and-isolation.md)
- **Date:** 2026-12-03
- **Context:** LerniaLMS architecture review

## Decision

1. **No per-school subdomains.** A single domain serves every school.
   Routing is determined by the user's role:
   - `/app` — school admin
   - `/teacher` — teacher
   - `/student` — student
   - `/sys-admin` — platform superadmin
2. **Data isolation uses `schoolId`** stored on every school-owned table,
   rather than a separate database/schema per tenant.
3. **Stateless authentication**: a JWT access token in memory + an HttpOnly
   refresh token cookie. There is no server-side session.
4. **One origin at deploy time**: the reverse proxy serves the web app at `/`
   and the API at `/v1`, so cookies never cross origins.

## Consequences

- Every new query **must** filter by `schoolId` (except `SUPERADMIN`).
  Because there is no RLS, a missing filter is a data-leak risk. Cross-school
  regression tests are required (see `BUGFIX-TODO.md` 5.1).
- `School.slug` is still stored for branding/identity purposes, but it is not
  used to resolve the tenant from the `Host` header.
- `User.email` is globally unique; one person cannot yet belong to two schools.
  If that requirement appears, change it to `@@unique([schoolId, email])` and
  review the login flow.
- `app.set("trust proxy", 1)` is only correct if the API is always behind a
  single reverse proxy. If the API is exposed directly, remove that line so
  `X-Forwarded-For` cannot be spoofed.
