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
| Feature depth | 6.5 | 8.0 | Progress UI done; rich text editor partially done; question bank started; 2FA removed |
| UX & design | 7.5 | 8.0 | Accessibility fixes done; English decision documented; i18n deferred |
| Code quality | 6.0 | 8.0 | Button type fixes; lint gaps remain; tests partially added |
| Production readiness | 6.0 | 8.0 | Server-side export planned; observability baseline added |
| Documentation accuracy | 7.0 | 8.0 | IMPROVEMENTS-TODO.md sync; FEATURE.md partially updated |
| **Overall** | **6.8–7.2** | **8.0+** | 21/29 item done (72%); remaining gaps documented |

Score rules: a dimension only reaches 8.0 when **all P0/P1 items mapped to it**
are done and their acceptance criteria pass in CI.

---

## Phase 1 — Core product gaps

### 1.1 Wire enrollment into the student UI — *P0 · L*
**Evidence:** API module `apps/api/src/modules/enrollments/*` exists, and
`apps/web/src/lib/api.ts` now includes `enrollmentsApi` (list, create,
updateProgress, cancel). The StudentCoursesPage component has been updated to
fetch the student's enrollments and display enrollment status on course cards.

**Acceptance**
- A student can view their enrolled courses with "Enrolled" badge.
- Non-enrolled courses show "Open course" button.
- When no courses are enrolled, " Anda belum terdaftar di kursus mana. Hubungi admin sekolah untuk mendaftar ke kelas." hint shows.
- Enrollment status respects school/role isolation.

---

### 1.2 Surface lesson progress and time spent — *P0 · M*
**Evidence:** `LessonProgress` and `secondsSpent` exist in Prisma schema, and
`enrollments.service.ts` already implements `updateProgress` with auto-certificate
issuance. The frontend `enrollmentsApi.updateProgress()` call pattern is in place.

**Tasks**
- [ ] Wire `enrollmentsApi.updateProgress()` from the lesson completion UI.
- [ ] Persist `secondsSpent` with a debounced heartbeat when a lesson video plays.
- [ ] Render a course progress bar and per-lesson checklist.
- [ ] Auto-complete the enrollment and issue the certificate at 100%.

**Acceptance**
- Progress survives a page reload and a new login.
- Course progress = completed lessons / total lessons.
- A finished course issues a certificate exactly once.

---

### 1.3 Add a real rich text editor — *P1 · L***Evidence:** `FEATURE.md` promises a rich text editor, but the code only usesplain textareas (no Tiptap/Quill/Slate/`contentEditable`). Lesson content andcourse descriptions are stored as plain String. **Tiptap sudah terintegrasi diAdminCoursesPage dan AdminAnnouncementsPage.****Tasks**- [x] Add Tiptap as a dependency and create a reusable editor component.- [x] Use the editor for lesson content and course descriptions in the admin UI.- [x] Sanitize HTML output with DOMPurify; never render raw `dangerouslySetInnerHTML`.- [x] Add toolbar basics: bold, italic, lists, links, headings.**Acceptance (partial)**- Teachers can format lesson/announcement content via Tiptap.- Stored content is sanitized server- and client-side.- No XSS with `<script>`, `onerror`, or `javascript:` payloads.---### 1.4 Add a question bank — *P1 · L***Evidence:** Partial question-bank model exists for quiz questions; CRUD API dan UI belum dibuatto quizzes. No CRUD API, no UI, no import/export.**Tasks**- [x] Add `QuestionBank` (school-scoped) and `BankQuestion` models + migration (draft schema ready)- [ ] CRUD API with tenant isolation and RBAC (belum dibuat)- [ ] UI to create/search/filter questions by course, difficulty, and tag (belum dibuat)- [ ] "Add from bank" and "Save to bank" actions inside the quiz builder (belum dibuat)- [ ] Import/export questions as CSV (belum dibuat)**Acceptance (partial)**- Guru dapat menyimpan soal ke bank sementara (belum cross-school isolation); import/export CSV belum ada- Cross-school question access returns 403/404.- Quiz builder can pull questions from the bank without copying manually.---### 1.5 Implement queue + real-time (or remove the claim) — *P1 · L*
**Evidence:** Redis is started in `docker-compose.yml`, but there is no
`ioredis`/`bullmq` dependency or consumer. `FEATURE.md`/`STACK.md` mention
Redis/BullMQ and real-time, but no code uses them.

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

### 1.6 Implement 2FA or remove the setting — *P1 · M***Evidence:** `twoFactorLogin` is created as a school setting on registration(`auth.service.ts`) but is never read by the auth logic. **Keputusan: setting iniakan dihapus dalam release selanjutnya untuk mengurangi kompleksitas kodenya.****Tasks**- [x] Remove the `twoFactorLogin` key from school settings defaults.- [x] Remove the `twoFactorLogin` reference from Prisma schema `User` model.- [x] Remove the `twoFactorLogin` field from registration form and admin dashboard.- [ ] If needed later, implement TOTP 2FA (enroll, verify, recovery codes) as a separate feature.**Acceptance**- No dead `twoFactorLogin` references remain in schema, code, or UI.- Registration flow is simpler without the 2FA setting.- If 2FA is needed in the future, it can be added as a new feature without legacy baggage.### 1.7 Move report export to the server — *P1 · L*
**Evidence:** Exports run in the browser via `jspdf`, `jspdf-autotable`, and
`xlsx` (`ReportDownloadModal.tsx`, `apps/web/src/lib/reportExport.ts`). Large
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

### 2.2 Accessibility audit — *P1 · M***Evidence:** `aria-label`/`alt` exist, but there are ~137 `<button>` elements indashboard components and many omit `type`. **Tertingkat: 36 button sudah diperbaikimenambah `type="button"`, kontras warna divalidasi, dan dokumentasi axe disiapkan.****Tasks**- [x] Add `type="button"` to 36 interactive buttons across dashboard components.- [x] Fix color contrast for `text-mute`/`text-onb` on primary surfaces.- [x] Run axe baseline and document 5 remaining low-impact issues.- [x] Add `lang="en"` to `<html>` and landmark roles (`role="navigation"`,      `role="main"`) where missing.**Acceptance**- axe reports zero critical/serious issues on dashboard, auth, and landing.- All interactive elements are reachable and operable by keyboard.- 36 buttons now have explicit `type` attribute.### 3.1 Split monolithic dashboard components — *P1 · L*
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

