# Security Checklist for New Controllers / Endpoints

Use this checklist for every new controller, endpoint, or background/webhook handler.

## AuthN / AuthZ
- [ ] Endpoint requires auth by default (no accidental `@Public()`).
- [ ] `@Roles(...)` is explicit and least-privilege.
- [ ] Service enforces **object-level authorization** (IDOR): every `find/update/delete` by ID is scoped by `schoolId` and/or owner/role rules (never trust ID alone).
- [ ] Cross-tenant access is denied for SUPERADMIN-only exceptions intentionally and documented.
- [ ] Tenant header (`x-school-slug`) is treated as untrusted; authorization uses JWT `schoolId` / DB checks.

## CSRF / Browser Safety
- [ ] Mutating endpoints (`POST/PUT/PATCH/DELETE`) work with global `CsrfGuard` (default deny for mutations).
- [ ] `@SkipCsrf()` is used **only** for genuine third-party webhooks/callbacks and the endpoint has another strong authenticity check (HMAC signature, secret token, mTLS, etc.).
- [ ] Cookie-authenticated endpoints always require CSRF.

## Input Validation
- [ ] DTOs validate all body fields (`class-validator`, max lengths, enums, formats, UUIDs where applicable).
- [ ] Query params are validated/bounded (DTO for `page/limit/search/filter`, `limit` max capped).
- [ ] Path params are validated (UUID/slug format) before use.
- [ ] No mass assignment: whitelist/forbidNonWhitelisted remains effective.

## Data Exposure
- [ ] Response returns minimum necessary fields (no secrets, password hashes, tokens, internal IDs that are not needed).
- [ ] Errors do not leak stack traces/internal SQL/provider details in production.
- [ ] Public endpoints are rate-limited and return only public-safe data.

## Abuse Controls
- [ ] Add `@Throttle()` for auth, upload, search, export, webhook, and expensive list endpoints.
- [ ] Add size limits/pagination caps for lists and uploads.
- [ ] File uploads validate magic bytes, allowed type/size, key/path ownership, and storage prefix.

## Security-Sensitive Flows
- [ ] Password/token flows use hashed tokens, expiry, one-time use, and revoke sessions when needed.
- [ ] Webhooks verify signature and amount/state; ignore replay/regressive status transitions.
- [ ] Signed URLs are short-lived, fail closed when secret missing, and never logged/stored signed.

## Tests / Verification
- [ ] Unit/service tests for happy path + authz denial + cross-tenant IDOR attempt.
- [ ] Typecheck passes (`pnpm --filter @lernialms/api typecheck`).
- [ ] Relevant API tests pass.
- [ ] For risky changes: add/update regression test before fixing bug.

## Observability
- [ ] Log security-relevant events without secrets/PII (failed login threshold, lockout, token reuse, signature failure, authz deny patterns as appropriate).
