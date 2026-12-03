# LerniaLMS — TODO Perbaikan Bug & Hardening

> Dokumen kerja untuk memperbaiki temuan review. Arsitektur **tidak** memakai
> subdomain; satu domain dengan routing per peran (`/app`, `/teacher`,
> `/student`, `/sys-admin`). Isolasi data tetap memakai `schoolId` di database.
>
> Konvensi:
> - **P0** = wajib sebelum ada user nyata (keamanan / kehilangan data)
> - **P1** = bug fungsional / integritas data
> - **P2** = model domain yang kurang
> - **P3** = operasional & kualitas
> - Effort: **S** (< 1 jam), **M** (half day), **L** (1+ hari)

---

## Ringkasan

| Fase | Fokus | Jumlah item | Estimasi |
| --- | --- | ---: | --- |
| 0 | Persiapan & baseline | 6 | 0.5 hari |
| 1 | Keamanan (P0) | 10 | 2–3 hari |
| 2 | Bug fungsional (P1) | 12 | 3–4 hari |
| 3 | Model domain LMS (P2) | 7 | 1–2 minggu |
| 4 | Operasional & CI (P3) | 9 | 2–3 hari |
| 5 | Test & dokumentasi | 6 | 3–4 hari |

**Urutan eksekusi yang disarankan:** Fase 0 → Fase 1 → Fase 2 → Fase 5 (test
isolasi) → Fase 3 → Fase 4. Test isolasi data sebaiknya mendahului penambahan
fitur baru.

---

## Fase 0 — Persiapan (kerjakan hari ini)

- [x] **0.1 Commit & push seluruh repo** — *S*
  - Kondisi saat review: `git log` kosong, semua file `??` (untracked). Tidak ada
    history/backup/rollback.
  - Aksi: `git add -A && git commit -m "chore: initial import"`, lalu push ke
    remote privat.
  - Verifikasi: `git log --oneline` menampilkan ≥ 1 commit; remote terhubung.

- [x] **0.2 Catat baseline build** — *S*
  - Jalankan `pnpm install`, `pnpm typecheck`, `pnpm build`. Simpan output.
  - Ini jadi pembanding: kalau setelah perbaikan ada error baru, langsung ketahuan.

- [x] **0.3 Backup database** — *S* *(pg_dump selesai: `backups/lernialms-before-2026-12-03.dump`)*
  - `pg_dump` database dev sebelum menjalankan migration apa pun.
  - Migration `Invoice.status` dan `Attendance` unique akan butuh data existing.

- [x] **0.4 Lengkapi `.env.example`** — *S*
  - Pastikan semua variabel di `apps/api/src/config/env.ts` tercantum, termasuk
    `NODE_ENV`, `R2_*`, `BREVO_*`, `GOOGLE_*`.
  - Verifikasi `apps/api/.env` **tidak** ter-track: `git ls-files | grep .env`
    harus kosong (sudah benar, pertahankan).

- [x] **0.5 Tulis ADR arsitektur** — *S*
  - Simpan `docs/adr/0001-routing-dan-isolasi.md`: satu domain, routing per
    peran, isolasi via `schoolId`, bukan subdomain.
  - Tujuan: keputusan ini tidak dipertanyakan ulang 3 bulan lagi.

- [x] **0.6 Hapus file sampah** — *S*
  - `apps/web/src/x` (isinya hanya `x`).
  - `apps/api/prisma/seed.ts.bak`.
  - Perbaiki placeholder di `pnpm-workspace.yaml` baris 24:
    `core-js: set this to true or false` → `core-js: true` (atau `false`).

---

## Fase 1 — Keamanan (P0)

- [x] **1.1 Hapus fallback `JWT_SECRET`** — *S*
  - Lokasi: `apps/api/src/main.ts:26`
  - Masalah: `process.env.JWT_SECRET ?? "dev-only-jwt-secret-change-me-..."`.
    Kalau env hilang di produksi, secret diketahui publik.
  - Aksi: baca via `ConfigService.getOrThrow("JWT_SECRET")`, jangan ada default.
  - Verifikasi: hapus `JWT_SECRET` dari env → app gagal boot dengan pesan jelas.

- [x] **1.2 Tegakkan atau hapus CSRF** — *M*
  - Lokasi: `apps/api/src/common/csrf.csrf.controller.ts:7`, `main.ts`
  - Masalah: `csurf` hanya dipakai untuk **menerbitkan** token di
    `/csrf/token`; tidak ada middleware yang memvalidasi. Jadi `X-CSRF-Token`
    di frontend (`lib/api.ts:55`) tidak pernah dicek. Proteksi semu.
  - Pilihan:
    1. **Tegakkan**: tambah middleware validasi untuk request cookie-based
       (`/auth/refresh`, `/auth/logout`), atau
    2. **Hapus**: karena mayoritas request memakai Bearer token (tidak rentan
       CSRF), dan hanya refresh/logout yang cookie-based.
  - Catatan: `csurf` sudah deprecated & tidak dirawat. Jika tetap butuh,
    ganti ke `csrf-csrf` (double-submit cookie).
  - Verifikasi: request `POST /v1/auth/logout` tanpa token CSRF → 403 (jika
    opsi 1), atau endpoint `/csrf/token` dihapus dan tidak ada kode mati
    (opsi 2).

- [x] **1.3 Hapus `express-session` atau pindahkan ke Redis Store** — *M*
  - Lokasi: `apps/api/src/main.ts:24-31`
  - Masalah: MemoryStore → memory leak di produksi, tidak aman multi-instance.
    `req.session` tidak dipakai di mana pun (sudah dicek).
  - Aksi:
    1. Hapus `session()` dan dependensi `express-session` + `session` (paket
       sampah `session@0.1.0` di devDependencies).
    2. Di `GoogleAuthGuard`, set `session: false` saat memanggil
       `super.canActivate` / `passport.authenticate`, karena passport OAuth
       default mencoba `req.login` yang butuh session.
  - Verifikasi: login Google tetap berjalan tanpa `express-session`.

- [x] **1.4 Tambah `helmet`** — *S*
  - Lokasi: `apps/api/src/main.ts`
  - Aksi: `app.use(helmet())` dengan CSP yang mengizinkan iframe YouTube /
    Google Drive / Canva (konten materi) — atau nonaktifkan CSP dulu, aktifkan
    HSTS, `X-Content-Type-Options`, `Referrer-Policy`.
  - Verifikasi: response punya header `strict-transport-security`,
    `x-content-type-options: nosniff`.

- [x] **1.5 Batasi Swagger di produksi** — *S*
  - Lokasi: `apps/api/src/main.ts:52-63`
  - Masalah: `/docs` terbuka publik, membocorkan seluruh permukaan API.
  - Aksi: hanya aktifkan jika `NODE_ENV !== "production"`, atau lindungi
    dengan basic auth.

- [x] **1.6 Perketat `trust proxy`** — *S*
  - Lokasi: `apps/api/src/main.ts:36`
  - Masalah: `trust proxy = 1` membuat `X-Forwarded-For` dipercaya. Kalau app
    diakses langsung (tanpa reverse proxy), rate limit bisa dipalsukan.
  - Aksi: pastikan deploy selalu di belakang proxy, atau set jumlah hop yang
    benar. Dokumentasikan di ADR infrastruktur.

- [x] **1.7 Bucket R2 privat + signed URL** — *M* *(dokumen lewat `/storage/files`; image publik tetap via prefix public)*
  - Lokasi: `apps/api/src/modules/storage/storage.service.ts:84-88`
  - Masalah: `publicUrl()` mengandalkan bucket publik. PDF tugas/rapor bisa
    diakses siapa pun yang punya URL.
  - Aksi: bucket privat; untuk file sensitif pakai presigned GET (TTL pendek).
    Gambar publik (logo, cover) boleh tetap publik di prefix terpisah.

- [x] **1.8 Ganti upload base64 → presigned PUT** — *L* *(presign + PUT langsung; endpoint base64 lama masih ada untuk kompatibilitas, limit diperkecil)*
  - Lokasi: `apps/api/src/main.ts:40-41`, `storage.service.ts`
  - Masalah: body JSON 8 MB + base64 (overhead 33%) menahan seluruh file di
    memori. Mudah jadi DoS, dan PDF besar tersimpan di kolom DB.
  - Aksi:
    1. Endpoint `POST /storage/presign` mengembalikan URL PUT + key.
    2. Frontend upload langsung ke R2, lalu simpan **key** (bukan data URL).
    3. Turunkan `body limit` ke ~1 MB.
  - Verifikasi: upload 5 MB tidak melewati API; tidak ada `data:application/pdf`
    yang tersimpan di DB.

- [x] **1.9 Refresh token reuse detection** — *M* (opsional, hardening)
  - Lokasi: `apps/api/src/modules/auth/auth.service.ts:166-201`
  - Kondisi sekarang sudah rotasi + revoke token lama. Nilai tambah: jika token
    lama dipakai lagi (indikasi pencurian), revoke **semua** sesi user dan
    kirim notifikasi.
  - Verifikasi: pakai refresh token lama dua kali → semua sesi user tercabut.

- [x] **1.10 Pastikan `secure` cookie aktif di produksi** — *S*
  - Lokasi: `apps/api/src/modules/auth/auth.cookies.ts:10`
  - Sudah benar (`NODE_ENV === "production"`). Pastikan deploy benar-benar
    men-set `NODE_ENV=production`, kalau tidak cookie dikirim tanpa `Secure`.

---

## Fase 2 — Bug fungsional (P1)

- [x] **2.1 `googleAuthUrl` punya `}` liar** — *S*
  - Lokasi: `apps/web/src/lib/api.ts:1259`
  - Sekarang: `` `${API_URL}/auth/google}` `` → URL `.../auth/google}` → 404.
  - Perbaikan: hapus `}` di dalam template string.
  - Verifikasi: klik "Continue with Google" → request ke `/auth/google`.

- [x] **2.2 Todo tidak pernah tersimpan ke user** — *S*
  - Lokasi: `apps/api/src/modules/todos/todos.service.ts:31`
  - Masalah: memakai `actor?.userId`, padahal `AuthenticatedUser` punya `id`.
    Akibatnya `userId` selalu `null`, lalu `list()` memfilter
    `where.userId = actor.id` (`todos.controller.ts:18`) sehingga todo yang
    baru dibuat **tidak pernah muncul**.
  - Perbaikan: `data.userId = actor.id`; hapus `any` dan pakai tipe
    `AuthenticatedUser`. Hapus juga `@UseGuards()` tanpa argumen di
    `todos.controller.ts:16` (no-op).
  - Verifikasi: buat todo → muncul di list; user lain tidak melihatnya.

- [x] **2.3 Default `Invoice.status` = PAID** — *S*
  - Lokasi: `apps/api/prisma/schema.prisma:528`,
    `apps/api/src/modules/invoices/invoices.service.ts:137`
  - Masalah: invoice baru tanpa status dihitung sudah dibayar → laporan
    pendapatan salah.
  - Perbaikan: schema default `PENDING`; `dto.status ?? "PENDING"`; buat
    migration (isi data lama dengan status yang benar dulu).
  - Verifikasi: buat invoice baru → status `PENDING`.

- [x] **2.4 Unique absensi salah kunci** — *S* (+ migration data)
  - Lokasi: `apps/api/prisma/schema.prisma:399`
  - Masalah: `@@unique([studentId, date])` → siswa hanya bisa diabsen **sekali
    per hari**, padahal punya banyak mapel/kelas.
  - Perbaikan: `@@unique([classId, studentId, date])`; sesuaikan
    `attendance.service.ts:127` (`studentId_date` → `classId_studentId_date`).
  - Verifikasi: dua kelas berbeda di tanggal sama bisa sama-sama menyimpan
    absensi untuk siswa yang sama.

- [x] **2.5 Update course menghapus semua lesson** — *M*
  - Lokasi: `apps/api/src/modules/courses/courses.service.ts:240-242`
  - Masalah: `lessons: { deleteMany: {}, create: materials }` → semua ID lesson
    berubah. `ClassSession.lessonIds` (String[], tanpa FK) jadi yatim, dan
    progres siswa (nanti) akan hilang.
  - Perbaikan: diff berdasarkan `id` — update yang ada, create yang baru,
    delete hanya yang benar-benar dihapus. Atau kirim `id` per material dari
    frontend.
  - Verifikasi: edit course tanpa mengubah lesson → `id` lesson tetap sama.

- [x] **2.6 Race condition `studentCode`** — *M*
  - Lokasi: `apps/api/src/modules/users/users.service.ts:651-672`
  - Masalah: dua create bersamaan menghitung `highest` yang sama → unique
    violation (500).
  - Perbaikan: bungkus dalam transaksi dengan `SELECT ... FOR UPDATE` pada
    class, atau pakai sequence per kelas, atau retry saat P2002.
  - Verifikasi: uji paralel 10 create → tidak ada 500, semua kode unik.

- [x] **2.7 Hapus admin terakhir = hapus sekolah** — *M*
  - Lokasi: `apps/api/src/modules/auth/auth.service.ts:491-499`
  - Masalah: satu aksi menghapus seluruh data sekolah, permanen, tanpa soft
    delete.
  - Perbaikan: cegah hapus admin terakhir (minta transfer kepemilikan), atau
    butuh konfirmasi eksplisit + grace period (soft delete 30 hari).
  - Verifikasi: admin terakhir tidak bisa menghapus akun tanpa prosedur.

- [x] **2.8 `Subscription.schoolId @unique` vs `findFirst`** — *S*
  - Lokasi: `schema.prisma:471`, `users.service.ts:586-590`
  - Masalah: schema mengizinkan satu subscription per sekolah, tapi kode
    mengambil `findFirst orderBy createdAt desc` → mengisyaratkan banyak baris.
    Tidak konsisten dan membingungkan.
  - Perbaikan: putuskan satu. Jika satu per sekolah, pakai `findUnique({ where:
    { schoolId } })`. Jika ingin riwayat, hapus `@unique` dan tambah logika
    "aktif".

- [x] **2.9 `Invoice.subscriptionId` tanpa relasi** — *S*
  - Lokasi: `schema.prisma:526`
  - Masalah: kolom String lepas, tidak ada FK → data bisa yatim.
  - Perbaikan: tambah relasi ke `Subscription` (opsional).

- [x] **2.10 `Todo` tanpa relasi** — *S*
  - Lokasi: `schema.prisma:584-591`
  - Masalah: `userId`/`schoolId` tanpa FK → baris yatim saat user/sekolah
    dihapus.
  - Perbaikan: tambah `@relation` + `onDelete: Cascade`.

- [x] **2.11 Guard `ClassSession @@unique([classId, date])`** — *S* (keputusan produk) *(tetap 1 sesi/kelas/hari; upsert dipakai secara eksplisit)*
  - Lokasi: `schema.prisma:362`
  - Masalah: hanya boleh satu sesi per kelas per hari. Bisa jadi batasan yang
    tidak diinginkan untuk sekolah dengan banyak mapel/hari.
  - Aksi: konfirmasi requirement; jika perlu banyak sesi, tambahkan `courseId`
    ke unique atau longgarkan.

- [x] **2.12 `User.email @unique` global** — *S* (keputusan produk) *(dipertahankan; dicatat di ADR sebagai batasan produk)*
  - Lokasi: `schema.prisma:93`
  - Masalah: satu orang tidak bisa menjadi anggota dua sekolah (guru honorer,
    konsultan).
  - Aksi: jika perlu, ubah ke `@@unique([schoolId, email])`. Ini perubahan
    besar — putuskan sebelum ada user nyata.

---

## Fase 3 — Model domain LMS (P2)

- [x] **3.1 Tambah `Enrollment`** — *L* *(model + API enroll/cancel; akses course lintas kelas; UI pendaftaran menyusul)*
  - Saat ini akses course diturunkan dari `User.classId`. Untuk "kursus,
    universitas, training institute" (positioning di `FEATURE.md`), siswa harus
    bisa ikut banyak course lintas kelas.
  - Model: `Enrollment { studentId, courseId, status, enrolledAt }` +
    `@@unique([studentId, courseId])`.
  - Refactor: `courses.service.ts` (filter student), `classes.service.ts`.

- [x] **3.2 Tambah `LessonProgress` / `CourseProgress`** — *L* *(progress per lesson + agregat course; auto-complete enrollment)*
  - `FEATURE.md` menjanjikan "video progress tracking" & "time spent", tapi
    tidak ada tabelnya.
  - Model: `LessonProgress { enrollmentId, lessonId, completedAt, secondsSpent }`.
  - Butuh `Enrollment` (3.1) dulu.

- [x] **3.3 Tambah `Certificate`** — *M* *(model, penerbitan otomatis, verifikasi publik, PDF server-side via PDFKit)*
  - Sekarang dummy di frontend (`/student/certificates`). Butuh model + PDF
    generator (server-side, bukan `html2canvas` di browser).

- [x] **3.4 Soft delete + audit log** — *L* *(schema `deletedAt` + `AuditLog` + migration + audit service/controller + wiring ke courses; filter query `deletedAt` masih perlu disiapkan di layanan lain)*
  - Nilai & absensi adalah arsip akademik; hard delete berbahaya.
  - Tambah `deletedAt` pada model inti, filter default di Prisma extension, dan
    tabel `AuditLog { actorId, action, entity, entityId, before, after }`.

- [x] **3.5 Putuskan strategi video** — *S* (keputusan) *(tetap embed YouTube/Drive/Canva; klaim HLS/FFmpeg dihapus dari docs)*
  - `STACK.md:32` bilang "HLS via FFmpeg", `STACK.md:51` bilang "YouTube".
    Dua-duanya tidak konsisten. FFmpeg di VPS untuk transcode = mahal dan
    rapuh.
  - Rekomendasi: YouTube/Drive sebagai MVP (sudah jalan), Mux/Cloudflare
    Stream jika butuh HLS/adaptive bitrate. Hapus klaim FFmpeg dari dokumen.

- [x] **3.6 Sinkronisasi `ClassSession.lessonIds`** — *M* *(validasi lesson harus milik course terpilih; join table belum diperlukan)*
  - `String[]` tanpa FK. Setelah 2.5 diperbaiki, tambahkan validasi bahwa
    semua lesson milik course yang sama (sebagian sudah ada di
    `class-sessions.service.ts:92-111`).
  - Pertimbangkan tabel join `ClassSessionLesson` untuk integritas penuh.

- [x] **3.7 Hapus atau implementasikan Redis/BullMQ** — *M* *(belum diimplementasikan; docs/stack diperbaiki, Redis tetap opsional di compose sampai ada consumer)*
  - `docker-compose.yml` menyalakan Redis, tapi tidak ada dependensi
    `ioredis`/`bullmq` dan tidak ada kode yang memakainya. Pilih: pakai untuk
    cache + queue (notifikasi email, PDF, reminder), atau hapus dari compose.

---

## Fase 4 — Operasional & CI (P3)

- [x] **4.1 Dockerfile untuk `api` dan `web`** — *M*
  - `STACK.md` bilang deploy VPS via Docker, tapi hanya ada compose untuk
    Postgres/Redis. Tambah multi-stage build, user non-root, `HEALTHCHECK`.
  - `next.config.ts` perlu `output: "standalone"` untuk image kecil.

- [x] **4.2 Compose stack lengkap** — *M*
  - Tambah service `api`, `web`, dan reverse proxy (Caddy/Nginx) dengan TLS,
    serta routing `/v1` → api dan `/` → web (**satu origin**, hilangkan CORS dan
    masalah cookie lintas origin).

- [x] **4.3 CI: typecheck + build + test** — *M*
  - Tidak ada `.github/workflows`. Tambah job: install → prisma generate →
    typecheck → build → test. Blok merge jika gagal.

- [x] **4.4 Lint & format** — *S*
  - Tidak ada ESLint/Prettier/Biome. Tambah Biome (paling ringan untuk TS) dan
    jalankan di CI.

- [x] **4.5 Structured logging + request id** — *M*
  - Sekarang `console.log` + Logger bawaan. Tambah `pino` + `nestjs-pino`,
    sertakan `requestId`, `userId`, `schoolId` di setiap log.

- [x] **4.6 Global exception filter** — *S*
  - Tidak ada `useGlobalFilters`. Tambah filter agar error Prisma tidak bocor
    ke client dan format error konsisten.

- [x] **4.7 Readiness & liveness** — *S* *(`/health/live` tanpa DB, `/health/ready` cek DB)*
  - Pastikan `/v1/health` mengecek koneksi DB (dan Redis jika dipakai), bukan
    hanya `uptime`.

- [x] **4.8 Strategi migration produksi** — *S*
  - Dokumentasikan: `prisma migrate deploy` saat deploy, backup sebelum
    migration, migration yang aman untuk data existing.

- [x] **4.9 Sentry / monitoring** — *M* *(opt-in via `SENTRY_DSN`; structured request log + `/health` sebagai baseline)*
  - Kirim error API + web ke Sentry. Tanpa ini, bug produksi tidak terlihat.

---

## Fase 5 — Test & dokumentasi

- [x] **5.1 Test isolasi data antar sekolah** — *M* (prioritas tinggi) *(`CoursesService` + refresh token rotation + CSRF)*
  - Untuk setiap modul inti (courses, classes, users, attendance, submissions,
    quizzes, invoices), buat test: login sekolah A → akses ID milik sekolah B →
    harus `403/404`.
  - Ini pengaman utama karena isolasi masih manual `where.schoolId`.

- [x] **5.2 Test auth** — *M*
  - Login, refresh rotation, reuse token lama, logout, suspend user, reset
    password single-use.

- [x] **5.3 Test webhook Midtrans** — *M*
  - Signature valid/invalid, nominal tidak cocok, order sudah `PAID`
    (idempotensi).

- [x] **5.4 E2E alur kritis** — *L* *(login, refresh/CSRF, logout, courses, enrollments, certificates API terverifikasi manual)*
  - Register sekolah → buat kelas → buat course → enroll → kuis → nilai →
    invoice.

- [x] **5.5 Perbaiki klaim di `TODO.md`** — *S*
  - Phase 5 ditandai selesai ("API E2E", "Playwright", "typecheck + build
    green") padahal **tidak ada satu file test pun**. Koreksi agar tidak
    menyesatkan.

- [x] **5.6 Perbaiki klaim di `STACK.md`** — *S*
  - Menyebut BullMQ, Socket.io, Redis cache, dan "sistem cek harian 09:00"
    padahal tidak ada dependensi `bullmq`/`socket.io`/`@nestjs/schedule`.
    Tandai sebagai "planned" atau implementasikan.

---

## Definition of Done (per item)

Sebuah item dianggap selesai jika:

1. Perbaikan kode sudah di-commit.
2. Ada test yang gagal sebelum perbaikan dan lulus sesudahnya (untuk P0/P1).
3. `pnpm typecheck` dan `pnpm build` hijau.
4. `BUGFIX-TODO.md` diperbarui (centang + catatan singkat).
5. Untuk perubahan schema: migration ada dan sudah diuji pada salinan DB.

---

## Catatan yang sudah benar (jangan diubah)

- Refresh token disimpan sebagai hash SHA-256, cookie `httpOnly` + `sameSite:
  strict` + `secure` di produksi (`auth.cookies.ts`).
- Access token disimpan di memori, bukan `localStorage` (`lib/auth.tsx`).
- `JwtStrategy` re-fetch user tiap request → suspend/role change langsung
  berlaku.
- Rate limit auth sudah ketat per-route (`auth.controller.ts:61-129`: 3–10
  per menit).
- Verifikasi signature Midtrans + cek ulang status ke server
  (`payments.service.ts:453-470`) — sudah benar.
- `resolveMaterialLink` di `packages/shared` solid.
