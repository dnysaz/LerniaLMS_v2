# Deep Security & Quality Check — 11 Dec 2026

Scope: backend API (NestJS/Prisma), web FE (Next.js), auth/session, tenant isolation, storage, payments, and the recent subdomain/portal-link changes.  
Method: static code review of controllers, guards, services, middleware, and key FE API/auth flows (no live pentest, no dependency audit run).

Legend: **Severity** = `Critical | High | Medium | Low | Info`.

## Status perbaikan (bertahap)

- [x] **#1 CSRF defense-in-depth** — DONE (mitigated). `CsrfGuard` sekarang global untuk semua method mutasi (`POST/PUT/PATCH/DELETE`), default-deny; endpoint webhook pihak ketiga harus opt-out eksplisit dengan `@SkipCsrf()` (hanya Midtrans notification). FE API client otomatis mengambil/mengirim CSRF token untuk request unsafe.
- [x] **#2 Midtrans replay/regression** — DONE (mitigated). Webhook tetap signature-verified (HMAC SHA-512) + amount check + idempotent settle; update status gagal/expire sekarang tidak menimpa order yang sudah `PAID/EXPIRED/FAILED` (anti-regression/out-of-order).
- [x] **#3 Storage hardening** — DONE (partial/mitigated). Signing dokumen sekarang fail-closed jika secret (`FILE_URL_SECRET`/`JWT_SECRET`) kosong/terlalu pendek; verify juga menolak saat secret tidak valid. Endpoint presign/verify/images/documents diberi throttle per-route. Folder presign dibatasi allowlist server-side (bukan path bebas dari client). Validasi key+magic-byte+signed-doc tetap ada.
- [x] **#4 IDOR / object-level authz audit** — DONE (targeted pass + regression tests diperluas). Diaudit jalur by-ID yang paling sensitif: notifikasi (markRead/remove kini scoped ke `recipientId` owner, delete pakai `deleteMany` scoped), todos (toggle/remove kini pakai owner+school scoped `findFirst`), board/announcements/assignments/quizzes/lessons/courses/submissions/attendance/class-sessions/classes/invoices/custom-pricing/settings/schools sudah cek school/role ownership di service. `plans.update` ditambah 404 saat plan tidak ada. Ditambah test regresi: `notifications`, `todos`, `invoices`, `board`, `announcements`, `assignments`, `lessons`, `quizzes`, `class-sessions`, `custom-pricing`, dan `courses` (existing). **Masih TODO**: integration test lintas-tenant otomatis untuk semua modul by-ID yang belum tercakup (mis. attendance/submissions/certificates/enrollments/payments/schools detail/update/delete/users detail/update/delete, dll).
- [x] **#5 Auth/session hardening lanjutan** — DONE (partial/mitigated). Password policy diperkuat: register/reset/change sekarang min 10 char + wajib huruf dan angka + tidak boleh mengandung local-part email; change/reset menolak password baru yang sama dengan password lama. FE (register/reset/change password admin+student) diselaraskan (minLength + pesan ID/EN). Startup production sekarang fail-fast jika `JWT_SECRET` lemah/kosong (<32 / nilai default) dan memvalidasi `FILE_URL_SECRET` bila diset. Ditambah anomaly/security logging minimal (tanpa PII): login gagal/locked, refresh-token reuse detected, dan Midtrans webhook signature/amount mismatch. Ditambah breached-password check opsional via HIBP k-anonymity (aktifkan `PASSWORD_BREACH_CHECK=true|1|hibp`), fail-open saat layanan tidak tersedia agar tidak memblokir auth. **Masih TODO (opsional/lanjutan):** alerting/metrics terpusat (SIEM/monitoring), rate-limit/telemetry dashboard, dan kebijakan kompleksitas lebih ketat jika dibutuhkan.
- [x] **#6 Input validation (pagination/query)** — DONE (targeted). Query tervalidasi lewat DTO untuk notifications (`limit/page` max 100), search, audit, invoices, todos, submissions, lessons, quizzes, assignments, board, plans, classes day, dan public school slug-availability. Search query dibatasi panjang maks 80 char. **Masih TODO (lanjutan):** standarkan DTO pagination/query pada endpoint list lain yang belum punya filter/pagination terstruktur (dan tambah cap limit bila pagination ditambahkan).
- [x] **#7 XSS** — DONE (no risky sink found). Satu-satunya `dangerouslySetInnerHTML` adalah JSON-LD statis di homepage; tidak ada `innerHTML/eval/new Function`. Tetap jangan masukkan user content ke JSON-LD/raw HTML.
- [x] **#8 Open-redirect `/go`** — DONE (hardened). Ditambah validasi format UUID untuk `id` dan validasi format slug sebelum redirect; host tetap fixed ke base domain dan role dibatasi.
- [x] **#9 Security headers/CORS** — DONE (sudah ada; catatan operasional). Helmet + CSP dasar + CORS credentialed dari env + body limit 1MB. Pastikan `CORS_ORIGINS`/HTTPS/HSTS dikonfigurasi benar di produksi.
- [x] **#10 Rate limiting** — DONE (partial). Upload/presign/verify/image/document kini punya throttle per-route; auth/contact/slug-availability sudah ada. Search dan reports-recap juga diberi throttle per-route. Endpoint list berat lain masih bisa diberi limit spesifik bila perlu.
- [x] **#11 Data exposure / error handling** — DONE (reviewed, accepted/minor). Payload publik sekolah minimal (id/slug/name) untuk kebutuhan redirect; tidak ada stack trace leak yang sengaja diekspos. Enumerator email tetap tradeoff umum.
- [x] **#12 Frontend token handling hardening** — DONE (partial/mitigated, low-risk). Access token tetap in-memory saja (bukan localStorage). CSRF token di-fetch/dedup hanya saat dibutuhkan; session restore tetap cookie+refresh. **Catatan:** ini bukan penghapusan penuh semua state client (masih ada cache profil non-sensitif di sessionStorage untuk UX), tapi tidak menyimpan token auth di storage persisten.
- [x] **#13 Code quality / IDOR test coverage** — DONE (batch lanjutan). Ditambah DTO query tervalidasi untuk notifications/search/audit/invoices/todos/submissions/lessons/quizzes/assignments/board/plans/classes-day/public-slug-availability, throttle search/reports, test regresi IDOR untuk notifications/todos/invoices/board (plus existing courses tenant test), dan checklist security controller baru (`docs/security-controller-checklist.md`). **Masih TODO (lanjutan):** standarkan DTO pagination/query di modul list lain yang belum punya pagination eksplisit, tambah integration test lintas-tenant untuk endpoint by-ID kritikal yang belum tercakup, dan pertimbangkan e2e test CSRF/global guard untuk endpoint mutasi baru.

---

## Executive Summary

Overall posture is **reasonably solid for an MVP**: JWT auth is enforced globally, role checks are global, Prisma parameterized queries are used (no raw SQL string building), refresh tokens are hashed + rotated with reuse-detection, passwords are bcrypt-hashed, Midtrans webhook verifies HMAC signature, document downloads are signed + private, and uploads are magic-byte validated. The biggest real risks are **missing defense-in-depth CSRF/abuse controls on some mutating endpoints**, a few **authorization/IDOR edge cases to verify**, and several **hardening/quality gaps** (rate limits, header/CSP assumptions, open-redirect hygiene, error/detail leakage, and minor code/consistency issues).

No confirmed SQL injection or direct XSS sink was found in the reviewed code paths.

---

## Findings

### 1) CSRF protection is partial (defense-in-depth gap)
- **Severity:** Medium (defense-in-depth; exploitability depends on auth mode)
- **Evidence:**
  - Global guards: `ThrottlerGuard -> JwtAuthGuard -> RolesGuard -> TenantGuard` (`apps/api/src/app.module.ts`). `CsrfGuard` exists but is **not** global; it is only applied explicitly.
  - CSRF-protected mutating routes (good): auth cookie/session flows (`register/login/forgot/reset/verify/resend/refresh/logout` in `apps/api/src/modules/auth/auth.controller.ts`) and all mutating user-admin routes + school self-update (`apps/api/src/modules/users/users.controller.ts`, `schools.controller.ts`).
  - Many other mutating routes have **no `@UseGuards(CsrfGuard)`**: settings, storage (presign/verify/images/documents), announcements, attendance, assignments, plans, enrollments, subscriptions, board, todos, notifications, invoices, payments (snap/confirm), custom-pricing, class-sessions, courses/classes/lessons/quizzes etc. (repo-wide: 21 CSRF-guarded usages vs 87 mutating handlers).
  - FE API client always sends `Authorization: Bearer <accessToken>` and only attaches `X-CSRF-Token` for unsafe methods (`apps/web/src/lib/api.ts`). Refresh token is stored as `HttpOnly` cookie (`auth.cookies.ts`, `sameSite: "strict"`, `secure` in prod).
- **Impact:** Because primary API auth is Bearer-header (not cookie), classic browser CSRF is largely **not applicable** to most endpoints. The gap matters for any endpoint that authenticates via cookies (refresh/logout already protected) and as defense-in-depth if cookie-auth is ever broadened. Public cookie-setting endpoints are protected (good).
- **Recommendation:** Decide an explicit policy: (A) bearer-only for API actions (document it) and keep CSRF mandatory on every cookie-authenticated mutating endpoint; or (B) enforce CSRF guard globally for all non-GET/HEAD/OPTIONS mutating routes (with a narrow allowlist for webhooks like Midtrans). At minimum add CSRF to any endpoint that can act on a cookie session.

### 2) Midtrans webhook is correctly signature-verified, but replay/idempotency relies on status checks
- **Severity:** Low
- **Evidence:** `POST /payments/midtrans/notification` is `@Public()` (`payments.controller.ts`) — correct for a webhook. `handleMidtransNotification` requires `MIDTRANS_SERVER_KEY`, verifies `sha512(order_id+status_code+gross_amount+serverKey)` with `timingSafeEqual`, ignores unknown orders, validates gross amount matches order, and settles only when status is settlement/capture-accept (`payments.service.ts` ~L470-L620). Settlement uses `updateMany where status != PAID` + invoice upsert inside a transaction (idempotent guard).
- **Impact:** Forged notifications are rejected. Replayed legitimate "settled" notifications are mostly harmless due to PAID/idempotent checks; replayed failure/expire notifications could flip a non-PAID order to EXPIRED/FAILED after the fact (edge case/race) and cause confusing state.
- **Recommendation:** Keep signature check (good). Also ignore status regressions (never move a PAID order backward), log/metric notification orderId+status, and consider verifying notification by re-fetching transaction status from Midtrans API server-side for high-value settlements.

### 3) Public/storage file serving: signed-document model is good; a few hardening gaps
- **Severity:** Medium
- **Evidence:**
  - `GET /storage/files` is public (`storage.controller.ts`). It validates `key` format (`validateFileKey`) preventing traversal/odd chars, treats `documents/`/`.pdf` as private, and **requires** HMAC `expires+sig` for documents (`verifyDocumentSignature`); images are public. Response sets `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox`, and `Content-Disposition: attachment` for documents (good).
  - Signing secret: `FILE_URL_SECRET ?? JWT_SECRET ?? ""` (`file-url.ts`). If both envs are missing/empty, signatures become deterministic/guessable (critical misconfig). TTL 30 min.
  - `Content-Disposition` filename is derived from `key.split("/").pop()`; key is regex-validated (safe chars) so header injection is unlikely (good). 
  - `presignUpload`/`verifyUpload`/`uploadImage`/`uploadDocument` require auth + roles (incl. STUDENT/TEACHER) but have **no per-user rate/size/quota limit beyond body/type checks** and no CSRF. `folder` is client-supplied (constrained indirectly by key prefixing in service — verify service enforces allowed prefixes).
  - `uploadDocumentDataUrl` is capped by 1MB JSON body parser / ~750KB decoded (noted in code) — good DoS bound.
- **Impact:** Document access control depends on secret strength and URL non-leakage (URLs are time-limited). Missing upload throttling/quota enables storage/cost abuse by an authenticated user.
- **Recommendation:** Fail-fast at boot if `FILE_URL_SECRET`/`JWT_SECRET` missing. Add throttling + per-user/day quotas for upload/presign endpoints; restrict allowed folders/prefixes server-side by role; consider short TTL for signed doc URLs (30m ok) and ensure signed URLs are never logged. Keep `attachment` + `sandbox` for docs (good).

### 4) Authorization / tenant isolation: generally good, but verify a few object-level checks
- **Severity:** Medium (needs verification)
- **Evidence:**
  - Global `JwtAuthGuard` + `RolesGuard` + `TenantGuard`. `TenantGuard` rejects when `x-school-slug` header is present but does not match the authenticated user's school (defense-in-depth) (`tenant.guard.ts`). Services mostly scope by `actor.schoolId` (seen in announcements/schools; pattern used across modules).
  - `schools.controller.ts` allows `SUPERADMIN` to rename/delete any school and requires CSRF for self-update (good). `audit.controller.ts` restricts ADMIN to own school + admin-only view.
  - Some endpoints take object IDs (e.g. notifications `PATCH/DELETE :id`, todos `:id`, board notes, submissions, etc.). Security depends on service-layer ownership checks (not fully reviewed per module).
- **Impact:** If any service fetches/mutates by ID without confirming `schoolId`/owner, a tenant user could act on another tenant's object (IDOR). The tenant header is untrusted (correctly treated) but also not sufficient alone.
- **Recommendation:** Audit each `findOne/update/remove` service for `where: { id, schoolId: actor.schoolId }` (or owner check). Add integration tests for cross-tenant ID access (read/write/delete) on key resources (users, classes, announcements, submissions, files, todos/notifications).

### 5) Auth/session hardening: solid baseline, a few improvements
- **Severity:** Low
- **Evidence:** Passwords hashed with bcrypt cost 12 (`auth.service.ts`). Login enforces lockout/failed-attempt tracking and resets on success. Refresh tokens are random, stored as SHA-256 hash only, rotated, and reuse triggers revocation of all user refresh tokens (theft detection). Refresh cookie is `HttpOnly`, `SameSite=Strict`, `Secure` in production, path-scoped to `/v1/auth` (`auth.cookies.ts`). Logout/refresh require CSRF. Registration/login/forgot/reset/verify throttled.
- **Gaps / notes:**
  - `/auth/refresh` throttled (30/60s) — fine; consider per-account/device signal. 
  - `register` is public + CSRF-protected + throttled (good) but still allows account/school creation abuse; consider CAPTCHA/email-domain controls if abuse appears.
  - Password policy is only min length 8 (DTO) — no complexity/breach checks (acceptable, but weak).
  - JWT secret/config not shown here; boot should fail if default/weak.
- **Recommendation:** Enforce strong `JWT_SECRET`/refresh secrets at startup; add password length >= 10-12 guidance and breached-password check if possible; keep lockout + rate limits; consider logging auth anomalies (without PII/secrets).

### 6) Input validation & injection
- **Severity:** Info / Low
- **Evidence:**
  - Global `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` (`main.ts`) — good mass-assignment protection.
  - Prisma ORM used throughout; no `$queryRaw/$executeRaw/$queryRawUnsafe` found in app code (only a health check uses `` $queryRaw`SELECT 1` `` which is a static template, not user-interpolated) (`health.controller.ts`). 
  - `class-validator` decorators on DTOs (examples seen: register/auth). Some query params are manually parsed (`limit/page` in notifications) — should be bounded/validated.
- **Impact:** SQL injection risk is **low** given Prisma usage and no unsafe raw queries found.
- **Recommendation:** Ensure *all* DTO/query params have validators (especially IDs as UUID, pagination bounds). Replace manual `Number()` parsing with DTOs + `@IsInt @Min @Max`.

### 7) XSS / HTML injection
- **Severity:** Low
- **Evidence:**
  - Only one `dangerouslySetInnerHTML` in web: `apps/web/src/app/page.tsx` injects `JSON.stringify(structuredData)` for JSON-LD. This is a common pattern; risk is low if data is trusted constants (verify `structuredData` contains no untrusted user input).
  - No `innerHTML`/`eval`/`new Function` found. React escaping is default.
  - User-generated content (announcements/todos/messages) is rendered as text in React (not reviewed exhaustively) — ensure no raw HTML rendering.
  - Email templates escape interpolated values (`escapeHtml` used in `mail.service.ts`, per prior work) — good.
- **Recommendation:** Keep JSON-LD data static/trusted; never pass user content into it. Add a lint rule banning `dangerouslySetInnerHTML` except approved cases.

### 8) Open redirect / portal redirect (`/go/[id]/[role]`) — constrained (good)
- **Severity:** Info
- **Evidence:** `apps/web/src/app/go/[id]/[role]/page.tsx` allows only `role` in `{teacher,student}`; fetches school by immutable ID from internal API; builds target as `https://${slug}.${BASE_DOMAIN}/${role}/login` where `BASE_DOMAIN` is env-configured and slug comes from DB (lowercased/trimmed). Invalid/missing -> redirects to `/`.
- **Impact:** Not an open redirect to arbitrary hosts because host is fixed to `*.${BASE_DOMAIN}` and role/path are constrained. Residual risk is only if `BASE_DOMAIN` is misconfigured or a malicious slug ever existed (slug is validated on write).
- **Recommendation:** Additionally validate slug format (`/^[a-z0-9-]+$/`) before redirect as defense-in-depth; consider rejecting reserved/empty slugs.

### 9) Security headers / CORS / transport
- **Severity:** Low
- **Evidence:** `helmet()` enabled with `crossOriginResourcePolicy: cross-origin` and a basic CSP (`default-src 'none'`, `frame-ancestors 'none'`, `base-uri/form-action 'self'`) (`main.ts`). CORS allows only configured origins with `credentials: true`. JSON body limit 1MB. Request logging with request id (good).
- **Gaps:** CSP is minimal (fine for API-only). No explicit HSTS config shown (often handled by proxy). CORS defaults to localhost if env missing — safe only in dev; production must set `CORS_ORIGINS`.
- **Recommendation:** Ensure prod sets strict `CORS_ORIGINS`, HTTPS/HSTS at edge, and keep body limits. Consider rate-limit/auth-failure logging and alerting.

### 10) Rate limiting coverage is uneven
- **Severity:** Medium
- **Evidence:** Global throttler 120/min default (`app.module.ts`). Sensitive auth endpoints have tighter per-route throttles (good). `contact` and public school slug lookup/slug-availability are throttled. But many expensive/abusable endpoints (uploads, presign, notifications list/mark-read loops, search/list endpoints, password reset confirm attempts are throttled) lack route-specific limits.
- **Impact:** Brute-force/abuse/DoS amplification on unthrottled authenticated endpoints (especially uploads and heavy list/search).
- **Recommendation:** Add per-route throttles for uploads/presign, login-adjacent and token endpoints (already partly done), and expensive list/search; add IP+user keying where appropriate.

### 11) Data exposure / error handling
- **Severity:** Low
- **Evidence:** Global exception filter exists (`AllExceptionsFilter`). Public school endpoints return only branding/slug/name (by design). `GET /public/schools/by-id/:id` exposes `{id, slug, name}` for any school id (needed for email redirect) — minimal, but enumerable by UUID probing (low risk since UUIDv7 not secret but unguessable-ish; still public info).
- **Impact:** Minor information disclosure (school existence/slug by id). Error messages in some services are explicit (useful but can reveal state, e.g. "Email is already registered" — common tradeoff).
- **Recommendation:** Keep public payload minimal (good). Consider generic responses where enumeration matters; ensure exception filter does not leak stack traces in prod.

### 12) Frontend auth/token handling
- **Severity:** Info / Low
- **Evidence:** FE uses Bearer access token in memory/storage via auth context (seen in API client) and sends cookies (`credentials: include`) for refresh flow. CSRF token is fetched/stored for unsafe requests. 401 triggers a single refresh retry (`__retried`).
- **Recommendation:** Prefer in-memory access token (not localStorage) to reduce XSS blast radius; keep refresh cookie HttpOnly (already). Ensure logout clears all client auth state.

### 13) Code quality / maintainability notes (non-security but important)
- **Severity:** Low
- **Evidence / observations:**
  - Inconsistent CSRF application across modules (policy unclear) — source of future regressions.
  - Some controllers parse query numbers manually (`notifications.controller.ts`) instead of validated DTOs.
  - `storage.controller.ts` sets `Content-Disposition` filename from key without RFC5987 handling (safe due to key charset, but brittle if rules change).
  - Recent subdomain work is clean: reserved slugs centralized (`common/utils/slug.ts`), registration retry handles slug race, edit checks reserved/taken; good.
  - Minor: `SubmissionsService` previously had an N+1 pattern (noted in history); re-check other list endpoints for N+1.
- **Recommendation:** Add a security checklist for new controllers (authz + DTO + throttle + CSRF policy + tenant scoping). Add tests for cross-tenant IDOR and for slug-reserved/taken flows.

---

## Confirmed-Good Controls (observed)

- Prisma ORM used; no unsafe raw SQL concatenation found. (`$queryRaw` only static healthcheck.)
- Global validation pipe with `whitelist + forbidNonWhitelisted + transform`.
- Global JWT auth, roles guard, tenant guard; public routes explicitly marked.
- Refresh-token rotation + hashed storage + reuse detection (revokes all sessions on reuse).
- Password hashing bcrypt (cost 12); login lockout / failed-attempt tracking.
- CSRF double-submit protection on cookie-auth flows (register/login/refresh/logout/reset/verify/resend) and on admin user/school mutation routes.
- Refresh cookie: HttpOnly, SameSite=Strict, Secure in prod, scoped path.
- Midtrans webhook signature (HMAC SHA-512) + amount match + idempotent settlement.
- Stored documents are signed, time-limited, served as attachment with `nosniff` + `sandbox` CSP; images public by design.
- File upload magic-byte validation and key format validation (path traversal guard).
- `/go` redirect constrained to own base domain and DB-resolved slug/known role (not an open redirect).

---

## Prioritized Remediation (practical)

1. **Define & enforce CSRF policy** (document bearer-vs-cookie auth; globally guard mutating cookie-auth endpoints or all mutating endpoints with webhook allowlist).  
2. **Add upload/presign rate limits + quotas + folder allowlist**; fail-fast when file-signing secret is missing.  
3. **IDOR audit pass**: verify every ID-based service query scopes by `schoolId`/owner; add cross-tenant tests.  
4. **Validate/bound all query params** (DTOs for pagination/IDs) and add throttles to expensive endpoints.  
5. **Harden config**: require strong JWT/FILE_URL secrets in prod; keep strict CORS/HSTS at edge.  
6. **Webhook hardening**: ignore backward status transitions for PAID orders; add notification audit logging.

---

## Notes / Residual Risk

- This is a static review, not a full penetration test. Dynamic testing (authz bypass, IDOR, race conditions, file upload polyglots, SSRF via any server-side fetchers) is still recommended.
- Dependency vulnerabilities were not scanned here (`npm/pnpm audit` / SCA) — run separately.
- The one `dangerouslySetInnerHTML` (JSON-LD) should remain trusted-static only.

*Report generated: 2026-12-11 (Asia/Makassar).*
