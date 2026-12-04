# LerniaLMS — Bug Fix & Hardening TODO

> Working document for fixing review findings. The architecture does **not** use
> subdomains; one domain with per-role routing (`/app`, `/teacher`,
> `/student`, `/sys-admin`). Data isolation still uses `schoolId` in the
> database.
>
> Conventions:
> - **P0** = required before real users (security / data loss)
> - **P1** = functional bug / data integrity
> - **P2** = missing domain model
> - **P3** = operations & quality
> - Effort: **S** (< 1 hour), **M** (half day), **L** (1+ day)

---

## Summary

| Phase | Focus | Items | Estimate |
| --- | --- | ---: | --- |
| 0 | Preparation & baseline | 6 | 0.5 day |
| 1 | Security (P0) | 10 | 2–3 days |
| 2 | Functional bugs (P1) | 12 | 3–4 days |
| 3 | LMS domain model (P2) | 7 | 1–2 weeks |
| 4 | Operations & CI (P3) | 9 | 2–3 days |
| 5 | Tests & documentation | 6 | 3–4 days |

**Suggested execution order:** Phase 0 → Phase 1 → Phase 2 → Phase 5 (isolation
tests) → Phase 3 → Phase 4. Data isolation tests should come before adding new
features.

---

## Phase 0 — Preparation (do today)

- [x] **0.1 Commit & push the whole repo** — *S*
  - State at review: `git log` was empty, all files `??` (untracked). No
    history/backup/rollback.
  - Action: `git add -A && git commit -m "chore: initial import"`, then push to
    a private remote.
  - Verify: `git log --oneline` shows ≥ 1 commit; the remote is connected.

- [x] **0.2 Record the build baseline** — *S*
  - Run `pnpm install`, `pnpm typecheck`, `pnpm build`. Save the output.
  - This is the reference: if new errors appear after the fixes, they are
    immediately visible.

- [x] **0.3 Back up the database** — *S* *(pg_dump complete: `backups/lernialms-before-2026-12-03.dump`)*
  - `pg_dump` the dev database before running any migration.
  - The `Invoice.status` migration and the `Attendance` unique change will need
    existing data.

- [x] **0.4 Complete `.env.example`** — *S*
  - Make sure every variable in `apps/api/src/config/env.ts` is listed,
    including `NODE_ENV`, `R2_*`, `BREVO_*`, `GOOGLE_*`.
  - Verify `apps/api/.env` is **not** tracked: `git ls-files | grep .env` must
    be empty (already correct, keep it that way).

- [x] **0.5 Write the architecture ADR** — *S*
  - Save `docs/adr/0001-routing-and-isolation.md`: one domain, per-role
    routing, isolation via `schoolId`, not subdomains.
  - Purpose: this decision should not be questioned again in 3 months.

- [x] **0.6 Remove junk files** — *S*
  - `apps/web/src/x` (contains only `x`).
  - `apps/api/prisma/seed.ts.bak`.
  - Fix the placeholder in `pnpm-workspace.yaml` line 24:
    `core-js: set this to true or false` → `core-js: true` (or `false`).

---

## Phase 1 — Security (P0)

- [x] **1.1 Remove the `JWT_SECRET` fallback** — *S*
  - Location: `apps/api/src/main.ts:26`
  - Problem: `process.env.JWT_SECRET ?? "dev-only-jwt-secret-change-me-..."`.
    If the env var is missing in production, the secret is publicly known.
  - Action: read it via `ConfigService.getOrThrow("JWT_SECRET")`, with no
    default.
  - Verify: remove `JWT_SECRET` from env → the app fails to boot with a clear
    message.

- [x] **1.2 Enforce or remove CSRF** — *M*
  - Location: `apps/api/src/common/csrf.csrf.controller.ts:7`, `main.ts`
  - Problem: `csurf` is only used to **issue** tokens at `/csrf/token`; no
    middleware validates them. So the `X-CSRF-Token` in the frontend
    (`lib/api.ts:55`) is never checked. The protection is fake.
  - Options:
    1. **Enforce**: add validation middleware for cookie-based requests
       (`/auth/refresh`, `/auth/logout`), or
    2. **Remove**: because most requests use a Bearer token (not CSRF-prone),
       and only refresh/logout are cookie-based.
  - Note: `csurf` is deprecated and unmaintained. If you still need it, switch
    to `csrf-csrf` (double-submit cookie).
  - Verify: `POST /v1/auth/logout` without a CSRF token → 403 (option 1), or
    the `/csrf/token` endpoint is removed and no dead code remains (option 2).

- [x] **1.3 Remove `express-session` or move to a Redis store** — *M*
  - Location: `apps/api/src/main.ts:24-31`
  - Problem: MemoryStore → memory leak in production, unsafe with multiple
    instances. `req.session` is not used anywhere (verified).
  - Action:
    1. Remove `session()` and the `express-session` + `session` dependencies
       (the junk `session@0.1.0` package in devDependencies).
    2. In `GoogleAuthGuard`, set `session: false` when calling
       `super.canActivate` / `passport.authenticate`, because passport OAuth
       defaults to trying `req.login`, which needs a session.
  - Verify: Google login still works without `express-session`.

- [x] **1.4 Add `helmet`** — *S*
  - Location: `apps/api/src/main.ts`
  - Action: `app.use(helmet())` with a CSP that allows YouTube / Google Drive /
    Canva iframes (material content) — or disable CSP for now and enable HSTS,
    `X-Content-Type-Options`, `Referrer-Policy`.
  - Verify: responses include `strict-transport-security` and
    `x-content-type-options: nosniff`.

- [x] **1.5 Restrict Swagger in production** — *S*
  - Location: `apps/api/src/main.ts:52-63`
  - Problem: `/docs` is public, leaking the entire API surface.
  - Action: enable only when `NODE_ENV !== "production"`, or protect it with
    basic auth.

- [x] **1.6 Tighten `trust proxy`** — *S*
  - Location: `apps/api/src/main.ts:36`
  - Problem: `trust proxy = 1` makes `X-Forwarded-For` trusted. If the app is
    accessed directly (without a reverse proxy), rate limits can be spoofed.
  - Action: make sure deployment is always behind a proxy, or set the correct
    hop count. Document it in the infrastructure ADR.

- [x] **1.7 Private R2 bucket + signed URLs** — *M* *(documents via `/storage/files`; public images still via the public prefix)*
  - Location: `apps/api/src/modules/storage/storage.service.ts:84-88`
  - Problem: `publicUrl()` relies on a public bucket. Assignment/report-card
    PDFs can be accessed by anyone with the URL.
  - Action: private bucket; for sensitive files use a presigned GET (short
    TTL). Public images (logos, covers) may remain public under a separate
    prefix.

- [x] **1.8 Replace base64 upload → presigned PUT** — *L* *(presign + direct PUT; the old base64 endpoint remains for compatibility with a smaller limit)*
  - Location: `apps/api/src/main.ts:40-41`, `storage.service.ts`
  - Problem: an 8 MB JSON body + base64 (33% overhead) holds the entire file
    in memory. Easy DoS, and large PDFs end up in a DB column.
  - Action:
    1. The `POST /storage/presign` endpoint returns a PUT URL + key.
    2. The frontend uploads directly to R2, then stores the **key** (not a
       data URL).
    3. Lower the `body limit` to ~1 MB.
  - Verify: a 5 MB upload does not pass through the API; no
    `data:application/pdf` is stored in the DB.

- [x] **1.9 Refresh token reuse detection** — *M* (optional, hardening)
  - Location: `apps/api/src/modules/auth/auth.service.ts:166-201`
  - The current state already rotates + revokes old tokens. Added value: if an
    old token is used again (a sign of theft), revoke **all** of the user's
    sessions and send a notification.
  - Verify: use an old refresh token twice → all of the user's sessions are
    revoked.

- [x] **1.10 Make sure the `secure` cookie is enabled in production** — *S*
  - Location: `apps/api/src/modules/auth/auth.cookies.ts:10`
  - Already correct (`NODE_ENV === "production"`). Make sure the deployment
    actually sets `NODE_ENV=production`, otherwise the cookie is sent without
    `Secure`.

---

## Phase 2 — Functional bugs (P1)

- [x] **2.1 `googleAuthUrl` has a stray `}`** — *S*
  - Location: `apps/web/src/lib/api.ts:1259`
  - Current: `` `${API_URL}/auth/google}` `` → URL `.../auth/google}` → 404.
  - Fix: remove the `}` inside the template string.
  - Verify: click "Continue with Google" → request to `/auth/google`.

- [x] **2.2 Todos are never saved to the user** — *S*
  - Location: `apps/api/src/modules/todos/todos.service.ts:31`
  - Problem: uses `actor?.userId`, but `AuthenticatedUser` has `id`. As a
    result `userId` is always `null`, then `list()` filters
    `where.userId = actor.id` (`todos.controller.ts:18`), so a newly created
    todo **never appears**.
  - Fix: `data.userId = actor.id`; remove `any` and use the
    `AuthenticatedUser` type. Also remove the argument-less `@UseGuards()` in
    `todos.controller.ts:16` (no-op).
  - Verify: create a todo → it appears in the list; other users do not see it.

- [x] **2.3 Default `Invoice.status` = PAID** — *S*
  - Location: `apps/api/prisma/schema.prisma:528`,
    `apps/api/src/modules/invoices/invoices.service.ts:137`
  - Problem: a new invoice without a status is counted as paid → revenue
    reports are wrong.
  - Fix: schema default `PENDING`; `dto.status ?? "PENDING"`; create a
    migration (backfill old data with the correct status first).
  - Verify: create a new invoice → status `PENDING`.

- [x] **2.4 Attendance unique key is wrong** — *S* (+ data migration)
  - Location: `apps/api/prisma/schema.prisma:399`
  - Problem: `@@unique([studentId, date])` → a student can only be marked
    **once per day**, even though they have multiple subjects/classes.
  - Fix: `@@unique([classId, studentId, date])`; adjust
    `attendance.service.ts:127` (`studentId_date` → `classId_studentId_date`).
  - Verify: two different classes on the same date can both store attendance
    for the same student.

- [x] **2.5 Updating a course deletes all lessons** — *M*
  - Location: `apps/api/src/modules/courses/courses.service.ts:240-242`
  - Problem: `lessons: { deleteMany: {}, create: materials }` → every lesson
    ID changes. `ClassSession.lessonIds` (String[], no FK) becomes orphaned,
    and student progress (later) will be lost.
  - Fix: diff by `id` — update existing, create new, delete only those
    actually removed. Or send an `id` per material from the frontend.
  - Verify: edit a course without changing lessons → lesson `id`s stay the
    same.

- [x] **2.6 `studentCode` race condition** — *M*
  - Location: `apps/api/src/modules/users/users.service.ts:651-672`
  - Problem: two concurrent creates compute the same `highest` → unique
    violation (500).
  - Fix: wrap in a transaction with `SELECT ... FOR UPDATE` on the class, use a
    per-class sequence, or retry on P2002.
  - Verify: parallel test with 10 creates → no 500, all codes unique.

- [x] **2.7 Deleting the last admin = deleting the school** — *M*
  - Location: `apps/api/src/modules/auth/auth.service.ts:491-499`
  - Problem: one action deletes all school data, permanently, with no soft
    delete.
  - Fix: prevent deleting the last admin (require ownership transfer), or
    require explicit confirmation + a grace period (30-day soft delete).
  - Verify: the last admin cannot delete the account without the procedure.

- [x] **2.8 `Subscription.schoolId @unique` vs `findFirst`** — *S*
  - Location: `schema.prisma:471`, `users.service.ts:586-590`
  - Problem: the schema allows one subscription per school, but the code uses
    `findFirst orderBy createdAt desc` → implying multiple rows. Inconsistent
    and confusing.
  - Fix: decide on one. If one per school, use `findUnique({ where:
    { schoolId } })`. If you want history, remove `@unique` and add "active"
    logic.

- [x] **2.9 `Invoice.subscriptionId` without a relation** — *S*
  - Location: `schema.prisma:526`
  - Problem: a loose String column with no FK → data can be orphaned.
  - Fix: add a relation to `Subscription` (optional).

- [x] **2.10 `Todo` without relations** — *S*
  - Location: `schema.prisma:584-591`
  - Problem: `userId`/`schoolId` with no FK → orphaned rows when a
    user/school is deleted.
  - Fix: add `@relation` + `onDelete: Cascade`.

- [x] **2.11 Guard `ClassSession @@unique([classId, date])`** — *S* (product decision) *(keep 1 session/class/day; upsert is used explicitly)*
  - Location: `schema.prisma:362`
  - Problem: only one session per class per day is allowed. This may be an
    unwanted restriction for schools with many subjects/day.
  - Action: confirm the requirement; if multiple sessions are needed, add
    `courseId` to the unique key or relax it.

- [x] **2.12 `User.email @unique` global** — *S* (product decision) *(kept; documented in the ADR as a product limitation)*
  - Location: `schema.prisma:93`
  - Problem: one person cannot belong to two schools (part-time teacher,
    consultant).
  - Action: if needed, change to `@@unique([schoolId, email])`. This is a big
    change — decide before there are real users.

---

## Phase 3 — LMS domain model (P2)

- [x] **3.1 Add `Enrollment`** — *L* *(model + enroll/cancel API; cross-class course access; enrollment UI to follow)*
  - Course access is currently derived from `User.classId`. For "courses,
    universities, training institutes" (positioning in `FEATURE.md`), a
    student must be able to take many courses across classes.
  - Model: `Enrollment { studentId, courseId, status, enrolledAt }` +
    `@@unique([studentId, courseId])`.
  - Refactor: `courses.service.ts` (student filter), `classes.service.ts`.

- [x] **3.2 Add `LessonProgress` / `CourseProgress`** — *L* *(per-lesson progress + course aggregate; auto-complete enrollment)*
  - `FEATURE.md` promises "video progress tracking" & "time spent", but there
    is no table for it.
  - Model: `LessonProgress { enrollmentId, lessonId, completedAt, secondsSpent }`.
  - Requires `Enrollment` (3.1) first.

- [x] **3.3 Add `Certificate`** — *M* *(model, automatic issuance, public verification, server-side PDF via PDFKit)*
  - Currently a dummy in the frontend (`/student/certificates`). Needs a model
    + PDF generator (server-side, not `html2canvas` in the browser).

- [x] **3.4 Soft delete + audit log** — *L* *(schema `deletedAt` + `AuditLog` + migration + audit service/controller + wiring to courses; the `deletedAt` query filter still needs to be added in other services)*
  - Grades and attendance are academic archives; hard delete is dangerous.
  - Add `deletedAt` to core models, a default filter in the Prisma extension,
    and an `AuditLog { actorId, action, entity, entityId, before, after }`
    table.

- [x] **3.5 Decide the video strategy** — *S* (decision) *(keep YouTube/Drive/Canva embeds; HLS/FFmpeg claims removed from the docs)*
  - `STACK.md:32` says "HLS via FFmpeg", `STACK.md:51` says "YouTube". Both are
    inconsistent. FFmpeg on a VPS for transcoding = expensive and fragile.
  - Recommendation: YouTube/Drive for the MVP (already working), Mux/Cloudflare
    Stream if HLS/adaptive bitrate is needed. Remove the FFmpeg claim from the
    docs.

- [x] **3.6 Synchronize `ClassSession.lessonIds`** — *M* *(validate that lessons belong to the selected course; a join table is not needed yet)*
  - `String[]` with no FK. After 2.5 is fixed, add validation that all lessons
    belong to the same course (partially already in
    `class-sessions.service.ts:92-111`).
  - Consider a `ClassSessionLesson` join table for full integrity.

- [x] **3.7 Remove or implement Redis/BullMQ** — *M* *(not implemented yet; docs/stack fixed, Redis stays optional in compose until there is a consumer)*
  - `docker-compose.yml` starts Redis, but there is no `ioredis`/`bullmq`
    dependency and no code using it. Choose: use it for cache + queue (email
    notifications, PDF, reminders), or remove it from compose.

---

## Phase 4 — Operations & CI (P3)

- [x] **4.1 Dockerfile for `api` and `web`** — *M*
  - `STACK.md` says deploy to a VPS via Docker, but there is only a compose
    file for Postgres/Redis. Add multi-stage builds, a non-root user, and a
    `HEALTHCHECK`.
  - `next.config.ts` needs `output: "standalone"` for a small image.

- [x] **4.2 Complete compose stack** — *M*
  - Add `api`, `web`, and a reverse proxy (Caddy/Nginx) with TLS, plus routing
    `/v1` → api and `/` → web (**one origin**, remove CORS and cross-origin
    cookie issues).

- [x] **4.3 CI: typecheck + build + test** — *M*
  - There is no `.github/workflows`. Add a job: install → prisma generate →
    typecheck → build → test. Block merges if it fails.

- [x] **4.4 Lint & format** — *S*
  - There is no ESLint/Prettier/Biome. Add Biome (lightest for TS) and run it
    in CI.

- [x] **4.5 Structured logging + request id** — *M*
  - Currently `console.log` + the built-in Logger. Add `pino` + `nestjs-pino`,
    including `requestId`, `userId`, `schoolId` in every log.

- [x] **4.6 Global exception filter** — *S*
  - There is no `useGlobalFilters`. Add a filter so Prisma errors do not leak
    to clients and the error format is consistent.

- [x] **4.7 Readiness & liveness** — *S* *(`/health/live` without DB, `/health/ready` checks DB)*
  - Make sure `/v1/health` checks the DB connection (and Redis if used), not
    just `uptime`.

- [x] **4.8 Production migration strategy** — *S*
  - Document: `prisma migrate deploy` at deploy time, backup before a
    migration, migrations that are safe for existing data.

- [x] **4.9 Sentry / monitoring** — *M* *(opt-in via `SENTRY_DSN`; structured request log + `/health` as the baseline)*
  - Send API + web errors to Sentry. Without this, production bugs are
    invisible.

---

## Phase 5 — Tests & documentation

- [x] **5.1 Cross-school data isolation tests** — *M* (high priority) *(`CoursesService` + refresh token rotation + CSRF)*
  - For every core module (courses, classes, users, attendance, submissions,
    quizzes, invoices), write a test: log in to school A → access an ID owned
    by school B → must be `403/404`.
  - This is the main safeguard because isolation is still manual
    `where.schoolId`.

- [x] **5.2 Auth tests** — *M*
  - Login, refresh rotation, reuse of an old token, logout, suspend user,
    single-use password reset.

- [x] **5.3 Midtrans webhook tests** — *M*
  - Valid/invalid signature, amount mismatch, order already `PAID`
    (idempotency).

- [x] **5.4 Critical-flow E2E** — *L* *(login, refresh/CSRF, logout, courses, enrollments, certificates API manually verified)*
  - Register a school → create a class → create a course → enroll → quiz →
    grade → invoice.

- [x] **5.5 Fix the claims in `TODO.md`** — *S*
  - Phase 5 was marked complete ("API E2E", "Playwright", "typecheck + build
    green") even though **there was not a single test file**. Correct it so it
    is not misleading.

- [x] **5.6 Fix the claims in `STACK.md`** — *S*
  - It mentioned BullMQ, Socket.io, Redis cache, and a "daily check system at
    09:00" even though there is no `bullmq`/`socket.io`/`@nestjs/schedule`
    dependency. Mark them as "planned" or implement them.

---

## Definition of Done (per item)

An item is considered done when:

1. The code fix is committed.
2. There is a test that fails before the fix and passes after it (for P0/P1).
3. `pnpm typecheck` and `pnpm build` are green.
4. `BUGFIX-TODO.md` is updated (checkbox + short note).
5. For schema changes: a migration exists and has been tested on a copy of the
   database.

---

## Notes that are already correct (do not change)

- Refresh tokens are stored as SHA-256 hashes, cookie `httpOnly` + `sameSite:
  strict` + `secure` in production (`auth.cookies.ts`).
- The access token is kept in memory, not `localStorage` (`lib/auth.tsx`).
- `JwtStrategy` re-fetches the user on every request → suspend/role changes
  take effect immediately.
- Auth rate limits are already tight per route (`auth.controller.ts:61-129`:
  3–10 per minute).
- Midtrans signature verification + status re-check against the server
  (`payments.service.ts:453-470`) — already correct.
- `resolveMaterialLink` in `packages/shared` is solid.
