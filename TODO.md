# LerniaLMS — Backend & Frontend Form TODO

## Phase 0 — Planning (done)
- [x] Monorepo scaffold (pnpm + Turborepo)
- [x] Auth backend + frontend
- [x] Dummy dashboards for 4 roles
- [x] All sidebar menus as separate pages with dummy data
- [x] Full English UI + API messages
- [x] General-purpose LMS positioning (no SD/SMP/SMK/madrasah)

## Phase 1 — Prisma schema expansion
- [x] Add models: Class, Course, Lesson, Quiz, Assignment, Submission, Grade
- [x] Add models: Attendance, Announcement, Plan, Invoice/Subscription
- [x] Add multi-tenancy: schoolId on all tenant-scoped models
- [x] Add relations + indexes
- [x] Create migration + update seed with dummy data
- [x] Update packages/shared types

## Phase 2 — Backend CRUD APIs (per module)
### Admin (school scope)
- [x] Classes CRUD + assign homeroom teacher
- [x] Announcements CRUD
- [x] Courses CRUD + publish/draft (basic)
- [ ] Users CRUD (already partial) + bulk CSV import
- [x] Quizzes & assignments CRUD (quizzes)
- [x] Attendance record + recap + export (basic CRUD)
- [x] Analytics endpoints (overview)
- [x] Plans & billing (plans CRUD) (invoices/subscriptions basic)
- [x] School settings (key-value)
### Teacher (own classes)
- [x] My courses (read + create)
- [x] Grading queue + save grades (submissions)
- [x] Schedule (read via classes/courses)
- [x] Attendance input (per class)
- [x] Announcements CRUD
- [x] Student list (users)
- [x] Analytics (overview)
### Student
- [x] My courses (read)
- [x] Assignments (list, submit)
- [x] Quizzes (list, submit)
- [x] Schedule (read via classes/courses)
- [x] Grades (read via submissions)
- [x] Certificates (dummy) 
- [x] Announcements (read)
- [x] Profile (read/update basic)
### Superadmin (platform scope)
- [x] Schools (list)
- [x] Platform users (list)
- [x] Plans CRUD
- [x] Revenue + invoices
- [x] Activity log (dummy)
- [x] Platform health (dummy)
- [x] Platform settings (dummy)

## Phase 3 — Swagger docs + RBAC guards + validation (DTOs)

## Phase 4 — Frontend forms wired to APIs
- [x] Admin pages forms (users) (others in progress)
- [x] Teacher pages forms (courses, grading, attendance, announcements)
- [x] Student pages (submit assignments/quizzes, profile)
- [x] Superadmin pages (schools, users, plans, settings)
- [x] Replace dummy data with API calls + loading/error states
- [x] Keep dummy fallback where API not ready
- [x] Todo List CRUD (create/toggle/delete per role)
- [x] Billing Notification H-30 hari (invoice due alerts)

## Phase 5 — Testing
- [ ] API E2E for new modules (belum ada)
- [ ] Playwright for forms + navigation (belum ada)
- [x] Typecheck + build green
- [x] Unit test isolasi tenant untuk `CoursesService` (Vitest)
- [x] Unit test CSRF double-submit (Vitest)
- [ ] Todo List E2E tested
- [ ] Notification system logika harian verified

## Notes
- Multi-tenancy via schoolId; superadmin bypasses school scope.
- Refresh token rotation already implemented.
- All new endpoints under /v1 with JWT guard.
- Dummy data remains until API wired; do not delete prematurely.
- Phase 4 complete: all role page forms wired to live APIs with dummy fallback.
- Phase 5 **belum** selesai: yang ada baru unit test (Vitest), belum E2E/Playwright.
- **Baru: Todo List CRUD** — bisa dibuat per-role (superadmin/admin/guru/siswa), bisa di-tick/dihapus.
- **Billing notification H-30** masih berupa UI/klaim; belum ada scheduler `@nestjs/schedule` yang menjalankannya.
- **Harga paket dinamis** — Superadmin bisa edit harga per student, menambah pajak dan diskon, serta mengatur siklus pembayaran (1/3/6/12 bulan). Form available di halaman /sys-admin/plans.
