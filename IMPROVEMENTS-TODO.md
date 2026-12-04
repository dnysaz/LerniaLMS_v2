# LerniaLMS — Improvement TODO (Target: 8/10 on Every Dimension)

> Working document created from the December 4, 2026 code review.
> Goal: close the real feature gaps and raise **every** score (features, UX,
> code quality, production readiness, documentation) to **at least 8/10**.
>
> Legend:
> - **Priority:** P0 = required for a real pilot, P1 = needed for 8/10, P2 = polish
> - **Effort:** S (< 1 hour), M (half day), L (1+ day)
> - Every item lists **evidence**, **tasks**, and **acceptance criteria**.

---

## Baseline vs target

| Dimension | Current | Target | Main levers |
| --- | ---: | ---: | --- |
| Feature breadth | 8.0 | 8.0 | Keep; do not regress |
| Feature depth | 6.0 | 8.0 | Enrollment UI, progress UI, rich text editor, question bank, 2FA |
| UX & design | 7.0 | 8.0 | Finish student flows, i18n decision, accessibility |
| Code quality | 5.5 | 8.0 | Split monoliths, remove `any`, tests, lint/CI |
| Production readiness | 6.0 | 8.0 | Server-side export, queue/real-time, E2E, observability |
| Documentation accuracy | 5.0 | 8.0 | Sync `FEATURE.md` with real status |
| **Overall** | **6.5–7.0** | **8.0+** | All of the above |

Score rules: a dimension only reaches 8.0 when **all P0/P1 items mapped to it**
are done and their acceptance criteria pass in CI.

---

## Phase 1 — Core product gaps

### 1.1 Wire enrollment into the student UI — *P0 · L*
**Evidence:** API module `apps/api/src/modules/enrollments/*` exists, but
`apps/web/src/lib/api.ts` has no `enrollmentsApi`, and
`apps/web/src/app/student/courses/page.tsx` only does
`redirect("/student/classes")`.

**Tasks**
- [ ] Add `enrollmentsApi` to `apps/web/src/lib/api.ts`
      (`list`, `get`, `enroll`, `cancel`, `progress`).
- [ ] Build a real `/student/courses` catalog: search, filter by class/category,
      course detail, "Enroll" button.
- [ ] Add a "My courses" section showing active enrollments and status.
- [ ] Show enrolled students on the teacher/admin course detail.
- [ ] Guard against duplicate enrollment and show clear empty/error states.
- [ ] Remove the redirect from `/student/courses`.

**Acceptance**
- A student can browse courses, enroll, see the course under "My courses", and
  cancel it.
- Enrolling twice returns a friendly message, not a 500.
- No `redirect()` remains on `/student/courses`.

---

### 1.2 Surface lesson progress and time spent — *P0 · M*
**Evidence:** `LessonProgress` and `secondsSpent` exist in
`apps/api/prisma/schema.prisma`, but the frontend never calls `/progress`.

**Tasks**
- [ ] Add progress calls to `enrollmentsApi` (or a dedicated `progressApi`).
- [ ] Add "Mark lesson complete" and an automatic completion trigger when the
      video/lesson ends.
- [ ] Persist `secondsSpent` with a debounced heartbeat.
- [ ] Render a course progress bar and a per-lesson checklist.
- [ ] Auto-complete the enrollment and issue the certificate at 100%.

**Acceptance**
- Progress survives a page reload and a new login.
- Course progress equals completed lessons / total lessons.
- A finished course issues a certificate exactly once.

---

### 1.3 Add a real rich text editor — *P1 · L*
**Evidence:** `FEATURE.md` promises a rich text editor, but the code only uses
plain textareas (no Tiptap/Quill/Slate/`contentEditable`).

**Tasks**
- [ ] Add a lightweight editor (recommend Tiptap) for lessons, announcements,
      and board notes.
- [ ] Store sanitized HTML; render through a sanitizer (DOMPurify) — never raw
      `dangerouslySetInnerHTML`.
- [ ] Add toolbar basics: bold, italic, lists, links, code, headings.
- [ ] Keep a plain-text fallback for older records.

**Acceptance**
- Teachers can format lesson/announcement content.
- Stored content is sanitized server- and client-side.
- No XSS with `<script>`, `onerror`, or `javascript:` payloads.

---

### 1.4 Add a question bank — *P1 · L*
**Evidence:** No question-bank model or endpoint; questions belong directly to a
quiz.

**Tasks**
- [ ] Add `QuestionBank` (school-scoped) and `BankQuestion` models + migration.
- [ ] CRUD API with tenant isolation and RBAC.
- [ ] UI to create/search/filter questions by course, difficulty, and tag.
- [ ] "Add from bank" and "Save to bank" actions inside the quiz builder.
- [ ] Import/export questions as CSV.

**Acceptance**
- A teacher can reuse one question across multiple quizzes.
- Cross-school question access returns 403/404.
- Quiz builder can pull questions from the bank without copying manually.

---

### 1.5 Implement queue + real-time (or remove the claim) — *P1 · L*
**Evidence:** Redis is started in `docker-compose.yml`, but there is no
`ioredis`/`bullmq` dependency or consumer. `FEATURE.md`/`STACK.md` mention
Redis/BullMQ and real-time.

**Tasks**
- [ ] Add BullMQ with Redis for outbound email, report generation, and reminders.
- [ ] Add a scheduled reminder job (assignment due, attendance recap).
- [ ] Add real-time updates (SSE or Socket.io) for notifications and quiz status.
- [ ] Add queues/Redis to `docker-compose.yml` and document the worker process.
- [ ] If not implementing: remove Redis/BullMQ/real-time claims from all docs.

**Acceptance**
- Sending a bulk email/report does not block the API request.
- A queued job is retried on failure and visible in logs.
- Docs and code agree on what is implemented.

---

### 1.6 Implement 2FA or remove the setting — *P1 · M*
**Evidence:** `twoFactorLogin` is created as a school setting on registration
(`auth.service.ts`) but is never read by the auth logic.

**Tasks**
- [ ] Implement TOTP 2FA (enroll, verify, recovery codes), or
- [ ] Remove the setting from the schema, registration defaults, and settings UI.
- [ ] Decide per-role enforcement (recommended: admin/superadmin).

**Acceptance**
- If implemented: a user with 2FA enabled cannot log in with password alone.
- If removed: no dead `twoFactorLogin` references remain.

---

### 1.7 Move report export to the server — *P1 · L*
**Evidence:** Exports run in the browser via `jspdf`, `jspdf-autotable`, and
`xlsx` (`apps/web/src/lib/reportExport.ts`, `ReportDownloadModal.tsx`). Large
reports will freeze the tab.

**Tasks**
- [ ] Add API endpoints: `GET /reports/:type/export?format=pdf|xlsx|csv`.
- [ ] Use `pdfkit` (already installed) and add `exceljs` for XLSX.
- [ ] Stream the file; enforce row limits and tenant isolation.
- [ ] Cache/queue large exports and notify when ready.
- [ ] Keep client export only as a fallback for tiny datasets.

**Acceptance**
- A 10k-row export downloads without blocking the UI.
- Export respects `schoolId` and role permissions.
- No full dataset is loaded into browser memory.

---

### 1.8 Sync documentation with reality — *P0 · S*
**Evidence:** `FEATURE.md` mixes shipped features, partial features, and plans
(e.g. "rich text editor", "enroll in courses", Redis/BullMQ).

**Tasks**
- [ ] Rewrite `FEATURE.md` with a status column: **Done / Partial / Planned**.
- [ ] Add an "Implemented vs planned" section and link this TODO.
- [ ] Update `STACK.md` to remove unimplemented claims.
- [ ] Add a short "Known limitations" section to `README.md`.

**Acceptance**
- Every feature listed as Done is demonstrably usable in the UI.
- No doc claims a dependency or integration the code does not use.

---

## Phase 2 — UX & accessibility

### 2.1 Make a clear language decision — *P1 · L*
**Evidence:** UI is English while pricing is in IDR (Rp) and the target market is
Indonesian institutions.

**Tasks**
- [ ] Decide: English-only (documented) **or** bilingual (recommended).
- [ ] If bilingual, add `next-intl` with `en` and `id` locales.
- [ ] Localize currency/date formatting (`Intl.NumberFormat("id-ID")`),
      not just strings.
- [ ] Persist language preference per user and per public visitor.

**Acceptance**
- A user can switch language and stays on the same page.
- Numbers, dates, and currency follow the selected locale.
- No hardcoded copy remains in components.

---

### 2.2 Accessibility audit — *P1 · M*
**Evidence:** `aria-label`/`alt` exist, but there are ~137 `<button>` elements
in dashboard components and many omit `type`.

**Tasks**
- [ ] Add `type="button"` everywhere (avoid accidental form submits).
- [ ] Verify keyboard navigation, focus rings, and modal focus traps.
- [ ] Check color contrast for `text-mute`/`text-onb` on all surfaces.
- [ ] Run axe/Lighthouse and fix all critical/serious issues.
- [ ] Add `lang` and landmark roles where missing.

**Acceptance**
- axe reports zero critical/serious issues on dashboard, auth, and landing.
- All interactive elements are reachable and operable by keyboard.

---

## Phase 3 — Code quality

### 3.1 Split monolithic dashboard components — *P1 · L*
**Evidence:** `AdminPages.tsx` 2,313 lines, `StudentPages.tsx` 2,235,
`SysAdminPages.tsx` 2,149, `TeacherPages.tsx` 1,668.

**Tasks**
- [ ] Split by feature into `components/dashboard/<role>/<feature>/`.
- [ ] Target < 300–400 lines per file.
- [ ] Move data fetching into hooks or server components.
- [ ] Lazy-load heavy routes (`dynamic import`) and verify bundle size drops.

**Acceptance**
- No dashboard file exceeds 400 lines.
- Build output shows reduced first-load JS for each role.
- Existing behavior is unchanged (covered by tests).

---

### 3.2 Remove `any` and tighten types — *P1 · M*
**Evidence:** Dashboard components use `useState<any>` and `(e: any)` widely.

**Tasks**
- [ ] Reuse/extend types in `apps/web/src/lib/api.ts`.
- [ ] Replace `any` with proper DTO/response types.
- [ ] Enable `@typescript-eslint/no-explicit-any` (error) in lint.
- [ ] Add shared types in `packages/shared` where API/web overlap.

**Acceptance**
- `grep -r ": any" apps/web/src` has no hits (or an allowlist with reasons).
- `pnpm typecheck` passes with strict settings.

---

### 3.3 Add real test coverage — *P0 · L*
**Evidence:** ~5 API test files for ~16k LOC; zero frontend/E2E tests.

**Tasks**
- [ ] API unit/integration: tenant isolation for every core module, auth
      rotation/reuse, payments webhook, attendance uniqueness.
- [ ] Frontend component tests for forms and critical states.
- [ ] Playwright E2E: register school → create class → create course → enroll →
      quiz → grade → certificate → invoice.
- [ ] Add coverage thresholds and run tests in CI.

**Acceptance**
- CI blocks merges when tests fail.
- Critical-flow E2E is green on every PR.
- API coverage ≥ 70% on core modules (courses, enrollments, auth, payments).

---

### 3.4 Add lint/format and CI gates — *P1 · S*
**Tasks**
- [ ] Add Biome (or ESLint + Prettier) with a shared config.
- [ ] Add `.github/workflows/ci.yml`: install → prisma generate → typecheck →
      lint → test → build.
- [ ] Add a pre-commit hook (lint + typecheck on staged files).

**Acceptance**
- A PR with a type error or lint error cannot merge.
- Formatting is consistent repo-wide.

---

## Phase 4 — Production readiness

### 4.1 Observability and error budgets — *P2 · M*
- [ ] Structured logs already exist; add `schoolId`/`userId` consistently.
- [ ] Add Sentry breadcrumbs for frontend and API.
- [ ] Add uptime + error-rate alerts and a simple status page.
- [ ] Add load test for the 10k-row export and contact form.

**Acceptance:** A failing request can be traced end-to-end by `requestId`.

### 4.2 Performance budget — *P2 · M*
- [ ] Set a first-load JS budget per route.
- [ ] Add Lighthouse CI for landing, pricing, login, and dashboards.
- [ ] Verify images use `next/image` and fonts are optimized.

**Acceptance:** Lighthouse performance ≥ 85 on key pages; no route above budget.

---

## Score impact map

| Item | Features | UX | Code | Production | Docs |
| --- | :---: | :---: | :---: | :---: | :---: |
| 1.1 Enrollment UI | ✓ | ✓ | | | |
| 1.2 Progress UI | ✓ | ✓ | | | |
| 1.3 Rich text editor | ✓ | ✓ | | | |
| 1.4 Question bank | ✓ | | | | |
| 1.5 Queue + real-time | ✓ | | | ✓ | |
| 1.6 2FA | ✓ | | | ✓ | |
| 1.7 Server-side export | ✓ | | | ✓ | |
| 1.8 Docs sync | | | | | ✓ |
| 2.1 i18n | | ✓ | | | |
| 2.2 Accessibility | | ✓ | ✓ | | |
| 3.1 Split components | | | ✓ | ✓ | |
| 3.2 Remove `any` | | | ✓ | | |
| 3.3 Tests | | | ✓ | ✓ | |
| 3.4 Lint/CI | | | ✓ | ✓ | |
| 4.1 Observability | | | | ✓ | |
| 4.2 Performance | | | | ✓ | |

---

## Suggested execution order

1. **Documentation sync (1.8)** — cheap, removes misleading expectations.
2. **Tests + CI (3.3, 3.4)** — lock behavior before refactors.
3. **Student flows (1.1, 1.2)** — biggest real-world gap.
4. **2FA decision (1.6)** and **accessibility (2.2)**.
5. **Rich text editor (1.3)** and **question bank (1.4)**.
6. **Code splitting/types (3.1, 3.2)**.
7. **Server export (1.7)**, **queue/real-time (1.5)**, **i18n (2.1)**.
8. **Observability/performance (4.1, 4.2)**.

---

## Definition of Done (per item)

1. Code is committed and deployed to staging.
2. Acceptance criteria have an automated test (or a documented manual check).
3. `pnpm typecheck`, lint, tests, and build are green.
4. Docs (`FEATURE.md`, `STACK.md`, this file) are updated.
5. The relevant score dimension is re-evaluated and recorded below.

## Score re-evaluation log

| Date | Dimension | Before | After | Notes |
| --- | --- | ---: | ---: | --- |
| 2026-12-04 | All | 6.5–7.0 | — | Baseline review |

---

## Out of scope (for now)

- Native mobile app
- SCORM/xAPI
- Live streaming
- Discussion forums
- Field-level encryption for PII
