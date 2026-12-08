# Audit Endpoint API — LerniaLMS (Backend NestJS ↔ Frontend Next.js)

> **Historical document.** For current status and fixes see
> [`check_7_dec.md`](./check_7_dec.md) (8 Dec 2026).

> Fokus: bug, security issue, dan ketidaksinkronan fitur BE vs FE.
> Sifat: read-only audit. Tidak ada kode yang diubah.
> Bukti format `path:line`. Konteks: 30 controller BE, ~25 model Prisma, 4 peran (SUPERADMIN/ADMIN/TEACHER/STUDENT), multi-tenant via `schoolId`.

> **Status update (5 Des 2026):** semua temuan P0–P3 sudah ditangani kecuali yang memang
> tidak bermasalah. `pnpm --filter @lernialms/api typecheck`, `pnpm --filter @lernialms/web
> typecheck`, dan `pnpm --filter @lernialms/api test` (21 tes) lulus.

## Ringkasan Severity

| # | Severity | Temuan | Lokasi | Status |
|---|----------|--------|--------|--------|
| 1 | Critical | `enrollmentsApi` FE rusak total (tidak compile) + tidak ada `ApiEnrollment` | `apps/web/src/lib/api.ts:1352-1379` | ✅ **DIPERBAIKI** |
| 2 | High | Magic-byte tervalidasi tidak dipakai di presign → upload HTML/SVG berbahaya | `storage.service.ts:118-172`, `storage/dto/presign-upload.dto.ts` | ✅ **DIPERBAIKI** |
| 3 | High | `validateFileKey` tidak cocok format key asli → `GET /storage/files` selalu 404/500 | `common/utils/file-validation.ts:73-83` | ✅ **DIPERBAIKI** |
| 4 | High | `avatarUrl` tanpa validasi URL → XSS via `data:`/`javascript:` | `auth/dto/update-profile.dto.ts:24-26`, `users/dto/update-user.dto.ts:44-48` | ✅ **DIPERBAIKI** |
| 5 | Medium | Endpoint `todos` & `search` tanpa `@Roles` (hanya JWT) | `todos/todos.controller.ts`, `search/search.controller.ts` | ✅ **DIPERBAIKI** |
| 6 | Medium | Sanitasi XSS hanya di `board`; konten lain (announcements/lessons/quizzes/submissions) tidak | `common/utils/sanitize.ts`, `board.service.ts` | ✅ **DIPERBAIKI** |
| 7 | Medium | FE build gagal: 12 error TS (duplikat atribut `type="button"`) | `AdminCoursesPage.tsx`, `AdminDashboard.tsx`, `TeacherPages.tsx` | ✅ **DIPERBAIKI** |
| 8 | Low | Rate limit global longgar (120 req/60s) | `app.module.ts:51` | ✅ **SUDAH ADA** (login sudah 5/5mnt) |
| 9 | Low | `PATCH /schools/me` tanpa `CsrfGuard` | `schools.controller.ts` | ✅ **DIPERBAIKI** |
| 10 | Low | `audit.list()` tanpa filter `schoolId` untuk superadmin | `audit.service.ts` | ✅ **TERVERIFIKASI AMAN** |
| 11 | Info | `paymentsApi.confirm` & `invoicesApi` — TIDAK ada masalah (sudah sinkron) | `api.ts:1029`, `invoices.controller.ts` | ✅ **OK** |

---

## 1. [CRITICAL] `enrollmentsApi` rusak total (FE tidak compile)

> **Status: ✅ SUDAH DIPERBAIKI**

`apps/web/src/lib/api.ts` — `enrollmentsApi` ditulis ulang:

- Tipe `ApiEnrollment` dan `EnrollmentProgressResult` sekarang didefinisikan.
- Semua method menerima dan mengirim `token`.
- `query` yang tidak ada di `RequestOptions` dihapus; `list()` mengikuti kontrak
  controller (`GET /enrollments` mengembalikan array).
- Path diseragamkan memakai template literal.
- `updateProgress` mengembalikan bentuk yang sama dengan service
  (`enrollmentCompleted` ikut disertakan).

## 2. [HIGH] Magic-byte tidak dipakai di presign upload

> **Status: ✅ SUDAH DIPERBAIKI**

Karena browser meng-upload langsung ke object storage, byte file tidak pernah
melewati API saat `presign`. Solusinya ditambahkan verifikasi setelah upload:

- `StorageService.verifyPresignedUpload()` mengambil 16 byte pertama dengan
  `Range: bytes=0-15`, memvalidasi signature lewat `validateFileType`
  (`ALLOWED_IMAGE_TYPES` / `ALLOWED_DOCUMENT_TYPES`), lalu menghapus objek dan
  menolak request bila tidak cocok.
- Endpoint baru `POST /storage/verify` (authenticated, owner-scoped).
- FE `uploadsApi.uploadFile()` memanggil endpoint verifikasi setelah PUT.

## 3. [HIGH] `validateFileKey` tidak cocok format key asli

> **Status: ✅ SUDAH DIPERBAIKI**

`validateFileKey` sekarang menerima key multi-segmen yang benar-benar
dihasilkan `StorageService`:

```
images/<owner>/<folder>/<timestamp>-<uuid>.png
documents/<owner>/<folder>/<timestamp>-<uuid>.pdf
curriculum/<owner>/<timestamp>-<uuid>.pdf
```

Pattern mengizinkan 1–3 segmen antara folder utama dan nama file, sambil tetap
menolak `..`, `//`, `\`, dan leading `/`.

## 4. [HIGH] `avatarUrl` tanpa validasi URL (XSS)

> **Status: ✅ SUDAH DIPERBAIKI**

- Ditambahkan `SAFE_AVATAR_URL_PATTERN` + `normalizeAvatarUrl()` di
  `common/safe-url.ts`: hanya menerima `http(s)://` atau data URL gambar raster
  (`png/jpeg/webp/gif`). `javascript:` dan `data:image/svg+xml` ditolak.
- `UpdateProfileDto.avatarUrl` dan `UpdateUserDto.avatarUrl` memakai `@Matches`
  + `@MaxLength(2_000_000)`.
- `auth.service.updateProfile()` dan `users.service.update()` menormalisasi nilai
  lewat `normalizeAvatarUrl()` (defense in depth).

## 5. [MEDIUM] `todos` & `search` tanpa `@Roles`

> **Status: ✅ SUDAH DIPERBAIKI**

- `TodosController` dan `SearchController` sekarang punya `@Roles("ADMIN",
  "TEACHER", "STUDENT", "SUPERADMIN")` eksplisit.
- Scope data sudah aman: `todos.service` memfilter `userId`/`schoolId`, dan
  `search.service` memfilter `schoolId` serta hierarki role.

## 6. [MEDIUM] Sanitasi XSS tidak konsisten

> **Status: ✅ SUDAH DIPERBAIKI**

- Ditambahkan `sanitizeUserText()` (strip tag + restore entitas umum) agar teks
  seperti `5 < 10` tidak berubah menjadi `5 &lt; 10` saat dirender React.
- Diterapkan pada:
  - `announcements.title` & `announcements.body`
  - `lessons.content`
  - `assignments.description`
  - `quizzes.description`, `prompt`, `answerKey`, `explanation`, `option.label`
  - `submissions.content` & `submissions.feedback` (termasuk saat grading)

## 7. [MEDIUM] FE build gagal — 12 error TS duplikat atribut

> **Status: ✅ SUDAH DIPERBAIKI**

- 12 atribut `type="button"` duplikat dihapus dari `AdminCoursesPage.tsx`
  (8×), `AdminDashboard.tsx` (2×), dan `TeacherPages.tsx` (2×).
- `enrollmentsApi` diperbaiki (lihat #1).
- Hasil: `pnpm --filter @lernialms/web typecheck` sekarang lulus.

## 8. [LOW] Rate limit global longgar

> **Status: ✅ SUDAH ADA — tidak perlu perubahan**

`POST /auth/login` sudah memakai throttle khusus
`@Throttle({ default: { limit: 5, ttl: 300_000 } })` di
`auth.controller.ts:87`. Limit global 120 req/menit tetap dipertahankan untuk
endpoint umum.

## 9. [LOW] `PATCH /schools/me` tanpa `CsrfGuard`

> **Status: ✅ SUDAH DIPERBAIKI**

`PATCH /schools/me` sekarang memakai `@UseGuards(CsrfGuard)`, konsisten dengan
endpoint mutasi lain.

## 10. [LOW] `audit.list()` tanpa filter sekolah untuk superadmin

> **Status: ✅ TERVERIFIKASI AMAN — tidak ada kebocoran lintas sekolah**

`AuditController` mengirim `actor.schoolId` untuk admin, dan superadmin tanpa
filter akan memanggil `audit.list(undefined)`. Service memakai
`where: { schoolId: null }`, sehingga yang tampil hanya log platform-level
(`schoolId` null), **bukan** log semua sekolah. Perilaku ini sudah aman.

## 11. [INFO] Sinkronisasi BE↔FE yang OK (bukan temuan)

> **Status: ✅ OK — tidak ada perubahan**

- `paymentsApi.confirm` → `POST /payments/confirm` ada, body cocok.
- `invoicesApi` (`api.ts:1211-1225`) sinkron dengan `invoices.controller.ts`.
- `POST /payments/midtrans/notification` `@Public()` + verifikasi signature
  `sha512` + `timingSafeEqual`. Baik.
- `users.controller.ts`: `@Get("email-status")` sebelum `@Get(":id")`. Baik.
- `GET /health/live` tidak menyentuh DB. Baik.
- `mail.service.ts` tidak pernah throw (by design). `subscriptions.update()`
  menolak `planId`/self-`ACTIVE` (by design).

---

## TODO (prioritas)

- [x] **P0** Perbaiki/hapus `enrollmentsApi` + definisikan `ApiEnrollment` (`api.ts:1352-1379`).
- [x] **P0** Hapus 12 duplikat atribut `type="button"` agar FE compile.
- [x] **P1** Terapkan validasi magic-byte di `presignUpload` (via `POST /storage/verify`).
- [x] **P1** Perbaiki `validateFileKey` agar cocok key multi-segmen.
- [x] **P1** Validasi `avatarUrl` (tolak `javascript:`/`data:image/svg`).
- [x] **P2** Tambah `@Roles`/filter `schoolId` pada `todos` & `search`.
- [x] **P2** Sanitasi `submissions.feedback`, `quizzes.answerKey`, `announcements.body`, `lessons.content`.
- [x] **P3** Rate-limit khusus `POST /auth/login` (sudah ada: 5 req / 5 menit).
- [x] **P3** Tambah `CsrfGuard` pada `PATCH /schools/me`.
- [x] **P3** Verifikasi audit lintas-sekolah untuk superadmin (aman: hanya log `schoolId = null`).
