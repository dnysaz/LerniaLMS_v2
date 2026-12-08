# Hasil Pemeriksaan Keamanan & Bug — LerniaLMS

**Tanggal:** 7 Desember 2026
**Ruang lingkup:** `apps/api` (NestJS), `apps/web` (Next.js), `packages/shared`, konfigurasi deployment (`docker-compose.yml`, Dockerfile, `.env.example`), dependency.
**Metode:** source-code review (auth, otorisasi, multi-tenant isolation, upload/storage, pembayaran, validasi input), konfigurasi keamanan, dan `pnpm audit --prod`. Tidak ada pengujian penetrasi runtime terhadap infrastruktur produksi (R2, Midtrans, Brevo, reverse proxy).
**Status kode:** selama proses perbaikan bertahap (7–8 Des 2026), **semua temuan H-1 s.d. L-6 sudah selesai ditindaklanjuti**. Perubahan terakhir di repo sebelum perbaikan audit ini dua hal yang sudah selesai sebelumnya:
- `2813cb9` — semua email komunikasi situs memakai `hello@lernialms.com`
- `dcbcebf` — banner kuning status pengembangan di atas navbar

---

## 0. Checklist Perbaikan

- [x] **H-1** — Dokumen di object storage kini dilindungi URL signed berumur pendek + verifikasi HMAC. *Selesai diperbaiki 7 Des 2026.*
- [x] **H-2** — Siswa/guru tidak lagi bisa membuat unggahan PDF (presign dibatasi ke ADMIN/SUPERADMIN) dan validasi magic-byte dijalankan server-side saat serve. *Selesai diperbaiki 7 Des 2026.*
- [x] **H-3** — Default deployment `docker-compose.yml` tidak aman. ✅ Diperbaiki 7 Des 2026.
- [x] **M-1** — Verifikasi email tidak ditegakkan saat login/registrasi; kini login & refresh menolak akun unverified. ✅ Diperbaiki 7 Des 2026.
- [x] **M-2** — `GET /plans` publik membocorkan plan non-publik dan jumlah subscriber. ✅ Diperbaiki 7 Des 2026.
- [x] **M-3** — Global search membocorkan konten draft/unpublished dan konten kelas lain kepada siswa. ✅ Diperbaiki 7 Des 2026.
- [x] **M-4** — Aplikasi web tidak mengirim security header. ✅ Diperbaiki 8 Des 2026.
- [x] **M-5** — `xlsx@0.18.5` memiliki 2 kerentanan High tanpa patch. ✅ Diperbaiki 8 Des 2026 (diganti `read-excel-file`; `.xlsx` ditulis via `jszip`).
- [x] **M-6** — Kerentanan dependency transitive (Prisma config & jsPDF/DOMPurify). ✅ Diperbaiki 8 Des 2026 (pnpm overrides; audit 0).
- [x] **M-7** — Upload via data URL tidak memvalidasi magic bytes. ✅ Diperbaiki 8 Des 2026 (validasi + test regresi).
- [x] **M-8** — `TenantGuard` memercayai header `x-school-slug` dari klien. ✅ Diperbaiki 8 Des 2026 (otorisasi berbasis `schoolId` JWT).
- [x] **L-1** — Dokumen disajikan `inline`. ✅ Diperbaiki 8 Des 2026 (dokumen `attachment`, gambar tetap `inline`).
- [x] **L-2** — Verifikasi sertifikat publik mengembalikan PII. ✅ Diperbaiki 8 Des 2026 (serial 128-bit + throttle + `no-store`).
- [x] **L-3** — Secret lokal di `.env`. ✅ Diverifikasi 8 Des 2026 (tidak ter-track git & tidak masuk image; rotasi = operasional).
- [x] **L-4** — Dokumentasi keamanan usang. ✅ Diperbarui 8 Des 2026 (banner status + koreksi klaim CSRF).
- [x] **L-5** — Batas upload dokumen tidak konsisten. ✅ Diperbaiki 8 Des 2026 (endpoint data URL ditandai legacy; batas ~750 KB sesuai body limit).
- [x] **L-6** — Health endpoint mengungkap uptime/service. ✅ Diperbaiki 8 Des 2026 (payload publik minimal).

---

## 1. Ringkasan Eksekutif

| Tingkat | Jumlah | Inti masalah |
| --- | ---: | --- |
| 🔴 Critical | 0 | Tidak ditemukan RCE, SQL injection, atau kebocoran lintas-tenant langsung |
| 🟠 High | 3 | Dokumen bisa diakses publik tanpa autentikasi; upload PDF oleh siswa/guru ke namespace bersama; default deployment berbahaya |
| 🟡 Medium | 8 | Verifikasi email tidak ditegakkan; kebocoran data di `/plans` dan search; header keamanan web belum ada; dependency rentan; validasi magic-byte tidak konsisten; tenant header dipercaya |
| 🔵 Low / Info | 6 | PDF `inline`, endpoint verifikasi sertifikat, secret lokal, dokumentasi keamanan usang, batas ukuran upload tidak konsisten |

**Status proses perbaikan:** H-1 ✅ selesai 7 Des 2026 (signed URL + HMAC). H-2 ✅ selesai 7 Des 2026 (presign PDF dibatasi + validasi magic-byte server-side saat serve). H-3 ✅ selesai 7 Des 2026 (docker-compose). M-1 ✅ selesai 7 Des 2026 (blokir login/refresh untuk akun unverified). M-2 ✅ selesai 7 Des 2026 (public plans only + `/plans/all`). M-3 ✅ selesai 7 Des 2026 (scoping pencarian siswa ke publik/kelas sendiri, lalu diperbaiki detail kombinasi `OR`/`AND`). M-4 ✅ selesai 8 Des 2026 (CSP + HSTS + X-Frame-Options + Referrer-Policy + Permissions-Policy + nosniff di `next.config.ts`). M-5 ✅ selesai 8 Des 2026 (`xlsx` diganti `read-excel-file`; penulisan `.xlsx` memakai `jszip`). M-6 ✅ selesai 8 Des 2026 (`pnpm.overrides` untuk `deepmerge-ts`, `effect`, `dompurify`; `pnpm audit --prod` bersih). M-7 ✅ selesai 8 Des 2026 (kedua jalur data URL kini memvalidasi magic bytes + test). M-8 ✅ selesai 8 Des 2026 (`TenantGuard` tidak lagi menjadikan header klien sebagai gerbang akses; `schoolId` JWT tetap sumber otorisasi). L-1 ✅ (disposition dokumen), L-2 ✅ (serial 128-bit + throttle), L-3 ✅ (verifikasi secret; rotasi operasional), L-4 ✅ (dokumen diperbarui), L-5 ✅ (batas upload disamakan), L-6 ✅ (payload health minimal). **Tidak ada temuan yang tersisa.**

**Penilaian umum:** fondasi keamanan cukup baik (JWT + role guard, scoping `schoolId`, validasi DTO global, Helmet/CORS, rotasi refresh token, lockout login, verifikasi signature webhook). Risiko terbesar ada pada **manajemen file/dokumen** dan **konfigurasi deployment**, bukan pada logika auth inti.

**Verifikasi terakhir (8 Des 2026):**

| Pemeriksaan | Perintah | Hasil |
| --- | --- | --- |
| Typecheck | `pnpm typecheck` | ✅ 4 tasks sukses |
| Unit test API | `pnpm --filter @lernialms/api test` | ✅ 11 file, 45 test lulus |
| Build web | `pnpm --filter @lernialms/web build` | ✅ sukses; header keamanan terverifikasi via `next start` |
| Lint | `pnpm -w lint` | ✅ 0 error, 55 warning (unused vars/directives) |
| Dependency audit | `pnpm audit --prod` | ✅ 0 kerentanan (dulu 6: 5 high, 1 moderate) |

---

## 2. Temuan — HIGH

### H-1. Dokumen di object storage dapat diakses tanpa autentikasi (`GET /v1/storage/files`)

- **Lokasi:**
  - `apps/api/src/modules/storage/storage.controller.ts:127-159` — `@Public()` pada `@Get("files")`
  - `apps/api/src/modules/storage/storage.service.ts:332-357` — `getObject()` langsung mengambil objek tanpa cek pemilik
  - `apps/api/src/common/utils/file-validation.ts:64-93` — `validateFileKey()` mengizinkan prefix `documents/`
- **Bukti:** endpoint publik menerima `?key=documents/<schoolId>/<folder>/<timestamp>-<uuid>.pdf`, memvalidasi pola key, lalu mengembalikan isi file. Tidak ada pengecekan `actor`, `schoolId`, role, atau kepemilikan. Header `Cache-Control: private` tidak membatasi siapa pun untuk mengambil file.
- **Dampak:** siapa pun yang memiliki/mendapat URL dokumen (kurikulum, PDF berisi data siswa/guru, dokumen internal sekolah) dapat mengunduhnya selamanya tanpa login. URL juga bisa bocor lewat referrer, screenshot, chat, log proxy, atau browser history. Ini pelanggaran access control (CWE-284/CWE-306).
- **Catatan:** key memuat UUID 8 karakter + timestamp sehingga sulit ditebak, tetapi bukan kontrol akses — URL yang sudah bocor tetap berlaku.
- **Rekomendasi:**
  1. Pisahkan route: gambar publik (avatar/logo/cover) tetap `@Public()`, sedangkan `documents/*` wajib authenticated.
  2. Untuk dokumen, cek `actor.schoolId` terhadap segmen owner di key, atau simpan metadata dokumen di DB (owner, school, entity terkait) dan otorisasi berdasarkan itu.
  3. Alternatif yang lebih baik: jangan pernah mengekspos key permanen; gunakan presigned GET berumur pendek (mis. 5 menit) yang dibuat setelah otorisasi.
  4. Untuk kurikulum yang memang perlu dibagikan, gunakan signed URL dengan masa berlaku terbatas.
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — `GET /v1/storage/files` sekarang mensyaratkan query `expires` + `sig` valid (HMAC-SHA256) untuk key dokumen, dan dokumen disajikan dengan `Cache-Control: private, no-store`. URL signed dibuat lewat `apps/api/src/common/utils/file-url.ts`.

### Ringkasan Perbaikan H-1 (7 Des 2026)
- `apps/api/src/common/utils/file-url.ts` (baru): `isDocumentKey`, `signDocumentUrl`, `stripDocumentUrlSignature`, `verifyDocumentSignature`.
- `apps/api/src/modules/storage/storage.controller.ts`: signature wajib untuk dokumen; URL presign/uploadDocument ditandatangani; `Cache-Control: private, no-store`.
- `apps/api/src/modules/storage/storage.service.ts`: `getObject` memvalidasi magic-byte dokumen sebelum mengembalikan isi; `presignUpload` menolak PDF untuk `TEACHER`/`STUDENT`.
- `apps/api/src/modules/courses|lessons|classes/*.service.ts`: URL dokumen ditandatangani saat read, dibuang sebelum simpan.
- `apps/api/src/common/utils/file-url.spec.ts` (baru): 6 test.

### H-2. Siswa/guru dapat membuat unggahan PDF di namespace dokumen sekolah; verifikasi magic-byte bersifat opsional

- **Lokasi:**
  - `apps/api/src/modules/storage/storage.controller.ts:36-59` — `POST /storage/presign` diberi `@Roles("ADMIN", "SUPERADMIN", "TEACHER", "STUDENT")`
  - `apps/api/src/modules/storage/storage.controller.ts:103-118` — `POST /storage/documents` hanya `ADMIN`/`SUPERADMIN`
  - `apps/api/src/modules/storage/storage.service.ts:119-173` — key PDF: `documents/<owner>/<folder>/...pdf`, `owner = actor.schoolId || actor.id`
  - `apps/api/src/modules/storage/storage.service.ts:180-234` — `verifyPresignedUpload()` hanya dipanggil jika klien memanggil `POST /storage/verify`; tidak ada status "pending/unverified"
- **Bukti:** presign mengizinkan `application/pdf` untuk semua role. Semua anggota sekolah berbagi prefix `documents/<schoolId>/...`. Klien bisa langsung memakai `key`/`url` yang dikembalikan tanpa pernah memanggil endpoint `verify`. Controller juga mengembalikan URL publik untuk dokumen segera setelah presign.
- **Dampak:**
  - Siswa dapat mengunggah PDF apa pun dan mendapatkan URL publik di domain API LerniaLMS (penyalahgunaan hosting, phishing, distribusi konten terlarang).
  - Verifikasi isi file bisa dilewati, sehingga objek non-PDF/berbahaya tetap tersimpan dan bisa disajikan.
  - Inkonsistensi otorisasi: jalur data-URL `uploadDocument` admin-only, tetapi jalur presign (yang justru dipakai untuk file besar) terbuka untuk semua role.
- **Rekomendasi:**
  1. Batasi presign `application/pdf` hanya untuk `ADMIN`/`SUPERADMIN`, atau untuk `TEACHER`/`STUDENT` hanya jika fitur submission memang membutuhkan PDF dan simpan di prefix terpisah per user (mis. `submissions/<userId>/...`).
  2. Jadikan verifikasi wajib: tandai objek sebagai `PENDING` (DB/metadata), dan tolak penyajian/pemakaian URL sampai `verify` sukses. Atau jalankan validasi magic-byte saat serve untuk objek yang belum terverifikasi.
  3. Terapkan kuota/rate limit unggahan per user/sekolah.
  4. Jika R2 public bucket dipakai untuk gambar, pastikan bucket tersebut tidak bisa menyajikan HTML/SVG dan tetap memakai `X-Content-Type-Options: nosniff`.
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — presign PDF kini dibatasi ke `ADMIN`/`SUPERADMIN`; validasi magic-byte ditambahkan pada `getObject` saat serve dokumen.

### H-3. Default deployment `docker-compose.yml` tidak aman (Postgres/Redis terbuka + kredensial lemah)

- **Lokasi:** `docker-compose.yml:8-29` (Postgres/Redis `ports` + kredensial), `docker-compose.yml:47-63` (env produksi + fallback `JWT_SECRET`)
- **Bukti:**
  - `ports: "5432:5432"` dan `"6379:6379"` mengikat ke semua interface, bukan `127.0.0.1`.
  - `POSTGRES_USER: lernia`, `POSTGRES_PASSWORD: lernia`, `DATABASE_URL` memakai kredensial yang sama.
  - `JWT_SECRET: ${JWT_SECRET:-dev-only-compose-secret-change-me-0123456789}` — jika env lupa diisi, produksi berjalan dengan secret yang diketahui publik.
  - `NODE_ENV: production` diset di compose, sehingga cookie `secure` aktif, tetapi secret default tetap berbahaya.
- **Dampak:** jika compose dijalankan di VPS/host yang dapat diakses publik, database dan Redis dapat diakses langsung dari internet; penyerang dapat membaca/mengubah data seluruh tenant, atau memalsukan JWT jika fallback secret terpakai. Ini bisa berujung kompromi total.
- **Rekomendasi:**
  1. Bind port development ke localhost: `"127.0.0.1:5432:5432"`, `"127.0.0.1:6379:6379"`.
  2. Hapus fallback secret; gagalkan startup jika `JWT_SECRET` tidak diset atau kurang dari 32/64 karakter acak.
  3. Gunakan password Postgres acak dari secret manager, bukan `lernia`.
  4. Untuk produksi, pisahkan compose produksi (tanpa port DB/Redis terbuka, tanpa default creds) dan dokumentasikan firewall.
  5. Pastikan Redis memakai `requirepass`/TLS jika diakses lintas host.
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — port Postgres/Redis/API/Web di-bind ke `127.0.0.1`; `JWT_SECRET` wajib diset (tanpa fallback); `POSTGRES_PASSWORD` wajib diset.

---

## 3. Temuan — MEDIUM

### M-1. Verifikasi email tidak pernah ditegakkan saat login/registrasi

- **Lokasi:**
  - `apps/api/src/modules/auth/auth.service.ts:60-129` — registrasi membuat user `role: "ADMIN"`, `status: "ACTIVE"`, `emailVerifiedAt: null`, langsung membuat session
  - `apps/api/src/modules/auth/auth.service.ts:133-204` — login hanya memblokir `status === "SUSPENDED"`; tidak memeriksa `emailVerifiedAt`
  - `apps/api/src/modules/auth/auth.controller.ts:75-92` — login langsung mengembalikan access token
- **Bukti:** email verifikasi dikirim (`verificationEmailPending`) tetapi tidak ada penolakan login/akses fitur sebelum verifikasi. Registrasi publik juga langsung membuat tenant + akun admin aktif.
- **Dampak:** siapa pun bisa mendaftar memakai alamat email yang bukan miliknya, membuat sekolah/tenant, dan langsung memakai akun admin. Ini membuka impersonation, spam tenant, dan penyalahgunaan kuota. (Saat ini dampaknya dibatasi oleh banner "belum menerima pengguna nyata", tetapi harus diperbaiki sebelum produksi.)
- **Rekomendasi:**
  1. Blokir login (atau batasi ke halaman "verifikasi email") sampai `emailVerifiedAt` terisi, kecuali untuk alur yang memang diundang admin.
  2. Jangan langsung membuat session penuh saat registrasi; kirim verifikasi dulu.
  3. Pertimbangkan registrasi invite-only / approval superadmin untuk mencegah pembuatan tenant liar.
  4. Pastikan email verifikasi tidak dapat dipakai ulang dan token kedaluwarsa.
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — `AuthService.login` dan `AuthService.refresh` kini menolak akun dengan `emailVerifiedAt === null` sebelum menerbitkan token.

### M-2. `GET /plans` publik membocorkan plan non-publik dan jumlah subscriber

- **Lokasi:** `apps/api/src/modules/plans/plans.controller.ts:32-37`, `apps/api/src/modules/plans/plans.service.ts:34-63`
- **Bukti:** endpoint `@Public()` memanggil `list(isPublic === "true")`. Tanpa query `?public=true`, `publicOnly=false` sehingga semua plan (termasuk `isPublic: false` / custom plan) dikembalikan, lengkap dengan `schoolCount` (jumlah subscription).
- **Dampak:** informasi bisnis internal (harga custom, paket privat, jumlah sekolah per paket) bocor ke publik. Web memakai `?public=true`, tetapi API tetap dapat dipanggil langsung.
- **Rekomendasi:**
  1. Ubah default menjadi `publicOnly = true` untuk request tanpa autentikasi.
  2. Hanya `SUPERADMIN` yang boleh melihat semua plan dan `schoolCount`; untuk publik, hapus `schoolCount`.
  3. Pertimbangkan endpoint terpisah `/plans/public` dan `/plans` (admin-only).
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — `GET /plans` default publik-saja (`publicOnly = true`) dan tidak mengembalikan `schoolCount`; plan lengkap dipindah ke `GET /plans/all` khusus `SUPERADMIN`; web memakai endpoint yang sesuai.

### M-3. Global search membocorkan konten draft/unpublished dan konten kelas lain kepada siswa

- **Lokasi:** `apps/api/src/modules/search/search.service.ts:165-243`
- **Bukti:** query `courses`, `lessons`, `quizzes`, dan `assignments` hanya memfilter `schoolId` (plus `teacherId` untuk guru). Untuk `STUDENT` tidak ada filter `status: "PUBLISHED"`, `classId`, atau enrollment. `announcements` sudah difilter audience, tetapi konten akademik tidak.
- **Dampak:** siswa dapat menemukan judul/deskripsi course, lesson, quiz, dan assignment yang belum dipublikasikan atau milik kelas lain di sekolah yang sama. Ini kebocoran metadata akademik (CWE-200) dan dapat membocorkan konten yang belum siap.
- **Rekomendasi:**
  1. Untuk `STUDENT`, tambahkan `status: "PUBLISHED"` pada course/lesson/quiz/assignment dan filter `classId`/enrollment seperti pada `courses.service.ts`/`quizzes.service.ts`.
  2. Untuk `TEACHER`, tetap batasi ke course miliknya.
  3. Tambahkan test regresi untuk pencarian lintas kelas dan draft.
- **Status:** ✅ **Diperbaiki** (7 Des 2026) — pencarian untuk siswa kini dibatasi ke course/lesson/quiz/assignment yang `PUBLISHED` dan dalam kelas/enrollment siswa. Perbaikan awal sempat menaruh class-condition dan keyword di key `OR` yang sama (tidak valid); kini dipisah lewat `AND` + `OR`.

### M-4. Aplikasi web tidak mengirim security header (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy)

- **Lokasi:** `apps/web/next.config.ts:1-8`
- **Bukti:** konfigurasi hanya `reactStrictMode` dan `poweredByHeader`. Tidak ada `headers()`. API memakai Helmet, tetapi halaman web (UI utama) tidak.
- **Dampak:** UI dapat di-embed dalam iframe (clickjacking), tidak ada CSP untuk memitigasi XSS, dan tidak ada HSTS di level aplikasi web. (HSTS mungkin ditangani reverse proxy, tetapi tidak ada di repo.)
- **Rekomendasi:** tambahkan `async headers()` di `next.config.ts`:
  - `Content-Security-Policy` (sesuaikan dengan Next.js; minimal `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`)
  - `X-Frame-Options: DENY` / `frame-ancestors 'none'`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy` (matikan kamera/mikrofon/lokasi jika tidak dipakai)
  - `X-Content-Type-Options: nosniff`
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `next.config.ts` kini mengirim `Content-Security-Policy` (default-src self, object-src none, base-uri self, form-action self, frame-ancestors none; script/style inline untuk bootstrap Next.js, domain Midtrans Snap, frame/img untuk materi YouTube/Canva/Drive/PDF blob), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, dan `Strict-Transport-Security` (produksi saja). Diverifikasi dengan `next build` + `next start` (header terkirim).

### M-5. `xlsx@0.18.5` memiliki 2 kerentanan High tanpa patch

- **Lokasi:** `apps/web/package.json:21`, `apps/web/src/lib/studentImport.ts:19-21` (baca), `:77-85` (tulis)
- **Bukti:** `pnpm audit --prod`:
  - `xlsx <0.19.3` — Prototype Pollution (GHSA-4r6h-8v6p-xvw6), **no patched version**
  - `xlsx <0.20.2` — ReDoS (GHSA-5pgg-2g8v-p4x9), **no patched version**
- **Dampak:** file Excel yang diunggah admin diparse di browser. File berbahaya dapat menyebabkan prototype pollution/ReDoS di sesi admin. Risiko lebih rendah karena hanya admin yang mengunggah, tetapi tetap merupakan jalur eksekusi di browser admin.
- **Rekomendasi:**
  1. Ganti `xlsx` dengan library yang aktif dipatch (mis. `exceljs`) atau versi SheetJS resmi terbaru dari CDN/registry resmi.
  2. Jika tetap memakai `xlsx`, batasi ukuran file, parse di Web Worker dengan timeout, dan jangan pernah memproses file dari sumber tidak tepercaya.
  3. Pertimbangkan parsing/validasi di server (API) dengan library yang aman.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `xlsx` dihapus dari dependency. Pembacaan `.xlsx`/`.xlsm` memakai `read-excel-file` (aktif dirawat, parser di Web Worker); `.csv`/`.txt` memakai parser internal; penulisan template dan export laporan memakai generator `.xlsx` sendiri di `apps/web/src/lib/xlsx.ts` berbasis `jszip` (sudah ada), dengan semua string ditulis sebagai `inlineStr` agar tidak dieksekusi sebagai formula. Ditemukan juga pemakaian `xlsx` di `reportExport.ts` (di luar temuan awal) dan ikut diganti. `pnpm audit --prod` turun dari 6 → 4 kerentanan (2 High `xlsx` hilang).

### M-6. Kerentanan dependency transitive (Prisma config & jsPDF/DOMPurify)

- **Lokasi:** `pnpm audit --prod`
- **Bukti:**
  - `deepmerge-ts <8.0.0` (High, GHSA-ggr8-5vv4-36mx) via `@prisma/client > prisma > @prisma/config`
  - `effect <=3.22.0` (High, GHSA-7589-6fvf-x4pw) via `@prisma/client > prisma > @prisma/config`
  - `dompurify <3.5.0` (High, GHSA-hrxw-jjj6-2g2j) via `jspdf` dan `jspdf-autotable`
  - `dompurify <3.4.18` (Moderate, GHSA-qm7q-q8h9-jg8q) via `jspdf`
- **Dampak:** `effect`/`deepmerge-ts` terutama dipakai oleh tooling konfigurasi Prisma (risiko runtime lebih kecil), sedangkan `dompurify` di jsPDF berpotensi relevan saat mengekspor/menampilkan HTML. Tetap perlu ditutup.
- **Rekomendasi:**
  1. Upgrade Prisma ke versi yang membawa `deepmerge-ts >=8.0.0` dan `effect >=3.22.1`.
  2. Upgrade `jspdf`/`jspdf-autotable` atau tambahkan `pnpm.overrides` untuk `dompurify >=3.5.0`.
  3. Jalankan `pnpm audit --prod` di CI dan fail jika ada high/critical.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `pnpm-workspace.yaml` memakai `overrides` untuk `deepmerge-ts@^8.0.0`, `effect@^3.22.1`, dan `dompurify@^3.5.1` (semua dependency transitive). Terpasang: `deepmerge-ts@8.0.2`, `effect@3.22.6`, `dompurify@3.5.1` (satu versi). Diverifikasi dengan `prisma validate`, `prisma generate`, typecheck, test API (27 lulus), build web, dan `pnpm audit --prod` → **0 kerentanan**.

### M-7. Upload via data URL tidak memvalidasi magic bytes

- **Lokasi:**
  - `apps/api/src/modules/storage/storage.service.ts:241-289` — `uploadImageDataUrl()` hanya memercayai MIME pada data URL
  - `apps/api/src/modules/storage/storage.service.ts:290-330` — `uploadDocumentDataUrl()` hanya memercayai prefix `data:application/pdf;base64,`
- **Bukti:** jalur presign memanggil `validateFileType()` (magic bytes), tetapi jalur `POST /storage/images` dan `POST /storage/documents` tidak. Buffer disimpan apa adanya dengan `ContentType` dari klien.
- **Dampak:** byte non-gambar/non-PDF dapat disimpan sebagai `image/png` atau `application/pdf`. Mitigasi `X-Content-Type-Options: nosniff` dan CSP `sandbox` menurunkan risiko eksekusi, tetapi kontrol validasi file menjadi tidak konsisten dan bisa dieksploitasi jika salah satu jalur penyajian berubah.
- **Rekomendasi:** panggil `validateFileType(buffer, ALLOWED_IMAGE_TYPES/ALLOWED_DOCUMENT_TYPES)` di kedua method sebelum `PutObjectCommand`; tolak dan jangan simpan jika tidak cocok.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `uploadImageDataUrl()` memanggil `validateFileType(buffer, ALLOWED_IMAGE_TYPES)` dan menolak jika MIME terdeteksi tidak sama dengan MIME yang dideklarasikan; `uploadDocumentDataUrl()` mewajibkan magic bytes `%PDF-`. Objek tidak dikirim ke storage bila validasi gagal. Ditambahkan `storage.service.spec.ts` (5 test).

### M-8. `TenantGuard` memercayai header `x-school-slug` dari klien

- **Lokasi:** `apps/api/src/common/guards/tenant.guard.ts:47-84`, `apps/web/src/middleware.ts:70-75`
- **Bukti:** guard membaca `headers["x-school-slug"]` untuk menentukan tenant. Header ini diisi middleware frontend, tetapi juga dapat dikirim langsung oleh klien ke API.
- **Dampak:** saat ini **rendah**, karena service lain tetap melakukan scoping berdasarkan `actor.schoolId` dari JWT. Namun, guard bisa dilewati dengan menghilangkan header (dianggap main site), dan logika tenant menjadi bergantung pada input klien. Jika suatu saat ada service yang memakai slug dari request, ini bisa menjadi eskalasi.
- **Rekomendasi:** resolve slug dari `Host`/`X-Forwarded-Host` di server (bukan header khusus klien), atau hapus guard ini dan andalkan scoping `schoolId` di service. Jika header tetap dipakai, validasi bahwa nilai berasal dari proxy tepercaya dan tidak dapat di-spoof.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `TenantGuard` tidak lagi memperlakukan header `x-school-slug` sebagai kontrol akses. Otorisasi tenant bersumber dari `schoolId` di JWT dan tetap discope di setiap service; bila header dikirim, nilainya hanya dicek konsistensinya terhadap sekolah user (dan ditolak jika tidak cocok). Menghilangkan header tidak lagi memberi akses "main site" yang lebih tinggi. Login guru/siswa dari domain utama tetap ditolak oleh `AuthService.login`. Ditambahkan `tenant.guard.spec.ts` (7 test).

---

## 4. Temuan — LOW / INFO

### L-1. Dokumen disajikan dengan `Content-Disposition: inline`

- **Lokasi:** `apps/api/src/modules/storage/storage.controller.ts:150-157`
- **Bukti:** `inline; filename="..."` untuk semua file, termasuk PDF.
- **Dampak:** PDF dirender langsung di browser. CSP `sandbox` membantu, tetapi untuk dokumen sebaiknya diunduh, bukan dirender inline (mengurangi risiko phishing/PDF viewer exploit).
- **Rekomendasi:** gunakan `attachment` untuk `documents/*`; pertahankan `inline` hanya untuk gambar.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `serveFile()` memakai `Content-Disposition: attachment` untuk dokumen dan `inline` hanya untuk gambar. Ditambahkan test di `storage.controller.spec.ts`.

### L-2. Endpoint verifikasi sertifikat publik mengembalikan PII

- **Lokasi:** `apps/api/src/modules/certificates/certificates.controller.ts:28-33`, `apps/api/src/modules/certificates/certificates.service.ts:106-122`
- **Bukti:** `GET /certificates/verify/:serial` (public) mengembalikan `studentName`, `courseTitle`, `schoolName`, `issuedAt`.
- **Dampak:** memang fitur verifikasi publik, tetapi serial harus benar-benar tidak dapat ditebak dan data yang ditampilkan minimal. Jika serial mudah ditebak/enumerasi, nama siswa bisa bocor.
- **Rekomendasi:** pastikan serial memakai entropi tinggi (UUID/32+ char acak), rate-limit endpoint, dan pertimbangkan hanya mengembalikan status valid + inisial nama.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — serial baru memakai 128 bit acak (`randomBytes(16)` → 32 hex), endpoint diberi `@Throttle` 20/menit dan `Cache-Control: no-store`. Nama siswa tetap ditampilkan karena itu tujuan verifikasi sertifikat; risiko enumerasi dihilangkan oleh entropy + rate limit. Ditambahkan test serial di `certificates.service.spec.ts`.

### L-3. Secret lokal di `apps/api/.env` (tidak ter-track git)

- **Lokasi:** `apps/api/.env` (untracked), `docker-compose.yml:47-63`
- **Bukti:** file lokal berisi nilai yang terlihat nyata untuk `JWT_SECRET`, `MIDTRANS_SERVER_KEY`, `BREVO_API_KEY`, dan kredensial R2. `git ls-files` hanya menemukan `.env.example`, dan `git log --all -- apps/api/.env` kosong → tidak pernah ter-commit.
- **Dampak:** aman selama tidak pernah dibagikan/di-commit. Namun, jika file ini pernah tersalin ke mesin lain, screenshot, atau backup, secret harus dianggap bocor. Compose juga memuat `.env` ke container produksi.
- **Rekomendasi:** rotasi semua secret yang pernah terekspos; gunakan secret manager untuk produksi; pastikan `.dockerignore`/CI tidak pernah mengirim `.env`; audit akses repo.
- **Status:** ✅ **Diverifikasi** (8 Des 2026) — `apps/api/.env` tidak pernah ter-commit (`git log --all` kosong), dan `.dockerignore` root mengecualikan `**/.env` sehingga tidak masuk build image; compose hanya membacanya saat runtime. Rotasi secret tetap tindakan operasional jika ada indikasi pernah terekspos; peringatan ditambahkan di `.env.example`.

### L-4. Dokumentasi keamanan usang/overclaim

- **Lokasi:** `SECURITY_FIXES_SUMMARY.md`, `check_by_claude.md`, `check_by_kilo.md`
- **Bukti:** `SECURITY_FIXES_SUMMARY.md` mengklaim "CSRF Protection Added to All State-Changing Endpoints", padahal `@UseGuards(CsrfGuard)` hanya ada di endpoint auth/users yang memakai cookie. Endpoint lain memakai Bearer token (tidak rentan CSRF), jadi secara keamanan OK, tetapi klaim dokumen menyesatkan.
- **Dampak:** auditan berikutnya bisa salah menyimpulkan status keamanan.
- **Rekomendasi:** perbarui dokumen dengan status aktual dan tanggal; tandai temuan yang sudah/tidak relevan.
- **Status:** ✅ **Diperbarui** (8 Des 2026) — `SECURITY_FIXES_SUMMARY.md`, `check_by_claude.md`, dan `check_by_kilo.md` diberi banner historis yang mengarah ke `check_7_dec.md`; klaim CSRF "semua endpoint" dikoreksi (hanya endpoint berbasis cookie; endpoint Bearer tidak rentan CSRF).

### L-5. Batas ukuran upload dokumen tidak konsisten

- **Lokasi:** `apps/api/src/modules/storage/dto/upload-document.dto.ts:9` (`MaxLength(1_000_000)`), `apps/api/src/main.ts:66` (`1mb` body), `apps/api/src/modules/storage/storage.service.ts:25` (`MAX_DOCUMENT_BYTES = 5 MB`)
- **Bukti:** jalur `POST /storage/documents` hanya menerima data URL maksimal 1.000.000 karakter (base64 ≈ 750 KB), sementara service/UI menyebut 5 MB. Jalur presign memang untuk file besar.
- **Dampak:** pengguna API yang memakai `POST /storage/documents` untuk PDF 1–5 MB akan gagal, meskipun UI web memakai presign. Ini bug fungsional/inkonsistensi, bukan celah keamanan.
- **Rekomendasi:** naikkan batas DTO/body jika endpoint data-URL memang dipakai, atau hapus/ tandai endpoint tersebut sebagai legacy dan arahkan semua PDF ke presign.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — endpoint `POST /storage/documents` ditandai `deprecated` (legacy) dengan batas eksplisit ~750 KB (`MAX_DOCUMENT_DATA_URL_BYTES`) agar konsisten dengan body parser 1 MB dan `MaxLength(1_000_000)` DTO. PDF besar tetap melalui presign (5 MB), sesuai alur web (`uploadsApi.uploadFile`). Ditambahkan test batas ukuran.

### L-6. Health endpoint publik mengungkap uptime

- **Lokasi:** `apps/api/src/modules/health/health.controller.ts:12-45`
- **Bukti:** `GET /health` dan `/health/live` mengembalikan `service`, `uptime`, `timestamp` tanpa autentikasi.
- **Dampak:** informasi fingerprinting skala kecil (jenis service, lama uptime). Tidak sensitif.
- **Rekomendasi:** biarkan untuk load balancer, tetapi batasi di level ingress jika tidak diperlukan publik.
- **Status:** ✅ **Diperbaiki** (8 Des 2026) — `/health`, `/health/live`, dan `/health/ready` kini hanya mengembalikan status minimal (`{ status: "ok" }` / `{ status: "ready" }`), tanpa nama service, uptime, atau timestamp. Ditambahkan test `health.controller.spec.ts`.

---

## 5. Kontrol Keamanan yang Sudah Baik (Terverifikasi)

- **Autentikasi & sesi**
  - Access token JWT disimpan di memori web; refresh token di cookie `httpOnly`, `sameSite: "strict"`, `secure` di produksi, path `/v1/auth`.
  - Rotasi refresh token + deteksi reuse: token lama yang dipakai lagi mencabut semua sesi user (`auth.service.ts:242-302`).
  - Lockout setelah percobaan login gagal berulang, dengan reset saat sukses (`auth.service.ts:133-204`).
  - Password di-hash dengan bcrypt; reset/verifikasi memakai token acak yang di-hash (`auth.service.ts:439-500`).
  - CSRF double-submit pada endpoint berbasis cookie (`refresh`, `logout`), token endpoint `Cache-Control: no-store`.
- **Otorisasi & isolasi tenant**
  - `JwtAuthGuard` global, `RolesGuard` global, `ValidationPipe` dengan `whitelist` + `forbidNonWhitelisted`.
  - Scoping `schoolId` konsisten di courses, quizzes, assignments, attendance, submissions, users, invoices, certificates, settings, notifications.
  - IDOR dicek: `assertCourseAccess`, `assertQuizAccess`, `assertCanManage`, `assertAccess` (certificates), notifikasi hanya untuk `recipientId` sendiri.
  - Subscription tidak bisa diaktifkan/ubah plan langsung; harus lewat pembayaran/kode (`subscriptions.service.ts:26-60`).
  - Webhook Midtrans memverifikasi signature, amount, dan idempotensi (`payments.service.ts`).
- **Input & file**
  - `helmet` (CSP, HSTS di produksi, frameguard, noSniff), CORS allowlist, body limit 1 MB, `trust proxy 1`, Swagger nonaktif di produksi.
  - `validateFileKey` mencegah path traversal; presign menandatangani `Content-Type` dan `Content-Length`; `verifyPresignedUpload` memeriksa magic bytes.
  - `sanitizeUserText` dipakai pada konten teks; `normalizeHttpUrl` untuk URL.
- **Lain-lain**
  - Contact form punya honeypot + rate limit 3/5 menit; escaping HTML pada email.
  - Tidak ada secret yang ter-commit di git.
  - `pnpm typecheck` bersih dan 45 test API lulus.

---

## 6. Rekomendasi Urutan Perbaikan

| Prioritas | Item | Effort | Alasan |
| --- | --- | --- | --- |
| 1 | **H-1** Auth/otorisasi untuk `documents/*` + signed URL | M | Kebocoran dokumen lintas siapa pun |
| 2 | **H-2** Batasi presign PDF per role + wajibkan verifikasi | M | Penyalahgunaan hosting & bypass validasi |
| 3 | **H-3** Amankan compose (bind localhost, hapus default secret) | S | Mencegah kompromi total jika ter-deploy |
| 4 | **M-1** Tegakkan verifikasi email / invite-only | M | Mencegah tenant & admin palsu |
| 5 | **M-2** Default `publicOnly=true` + sembunyikan `schoolCount` | S | Kebocoran info bisnis |
| 6 | **M-3** Filter status/class/enrollment di search siswa | S–M | Kebocoran konten akademik |
| 7 | **M-4** Security headers di Next.js | S | Clickjacking/XSS defense-in-depth |
| 8 | **M-5/M-6** Ganti `xlsx`, upgrade Prisma/jsPDF/DOMPurify | M | Dependency high tanpa patch |
| 9 | **M-7** Magic-byte check di upload data URL | S | Konsistensi validasi file |
| 10 | **M-8** Resolve tenant dari Host / hapus header trust | S | Menghilangkan input klien untuk tenant |
| 11 | **L-1…L-6** Perbaikan kecil & dokumentasi | S | Kebersihan operasional |

---

## 7. Lampiran — Detail `pnpm audit --prod`

| Package | Severity | Rentan | Patch | Path | Advisory |
| --- | --- | --- | --- | --- | --- |
| `xlsx` | High | `<0.19.3` | None | `apps__web>xlsx` | GHSA-4r6h-8v6p-xvw6 (Prototype Pollution) |
| `xlsx` | High | `<0.20.2` | None | `apps__web>xlsx` | GHSA-5pgg-2g8v-p4x9 (ReDoS) |
| `deepmerge-ts` | High | `<8.0.0` | `>=8.0.0` | `apps__api>@prisma/client>prisma>@prisma/config` | GHSA-ggr8-5vv4-36mx (stack exhaustion) |
| `effect` | High | `<=3.22.0` | `>=3.22.1` | `apps__api>@prisma/client>prisma>@prisma/config` | GHSA-7589-6fvf-x4pw (ReDoS) |
| `dompurify` | High | `<3.5.0` | `>=3.5.0` | `apps__web>jspdf[-autotable]>jspdf>dompurify` | GHSA-hrxw-jjj6-2g2j (SAFE_FOR_TEMPLATES bypass) |
| `dompurify` | Moderate | `<3.4.18` | `>=3.4.18` | `apps__web>jspdf[-autotable]>jspdf>dompurify` | GHSA-qm7q-q8h9-jg8q (nested form/orphaned tags) |

**Total:** 6 vulnerabilities — 5 high, 1 moderate.

---

## 8. Cakupan Review (file/modul yang diperiksa)

- **API core:** `main.ts`, `app.module.ts`, global guards (`jwt-auth`, `roles`, `tenant`, `csrf`, `throttler`), decorators, `csrf.ts`, `safe-url.ts`, `sanitize.ts`, `file-validation.ts`, `file-url.ts`, DTO validation.
- **Auth:** controller/service/strategies, register/login/refresh/logout, password reset, email verification, cookies, lockout, token rotation.
- **Storage:** controller/service, presign, verify, image/document data URL, `getObject`, key validation, public URL.
- **Akademik:** courses, lessons, quizzes, assignments, submissions, attendance, classes, enrollments, certificates, search, announcements, board, class-sessions.
- **Tenant/admin:** schools/public-schools, users, settings, plans, subscriptions, invoices, custom-pricing, payments (Midtrans webhook), reports, analytics, audit, todos, notifications.
- **Web:** `middleware.ts` (subdomain routing, cookie), `lib/api.ts`, `lib/auth.tsx`, `lib/studentImport.ts`, `next.config.ts`, komponen upload (AdminCoursesPage, StudentPages, SchoolBrandingPage).
- **Infra:** `docker-compose.yml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`, `.gitignore`, `.env.example`, CI workflow.

---

*Dokumen ini dibuat sebagai hasil audit read-only, kemudian diverifikasi melalui proses perbaikan bertahap. Seluruh temuan **H-1 s.d. L-6 sudah ditindaklanjuti** (lihat status ✅ di §0 dan tiap temuan); beberapa item Low/Info bersifat operasional (mis. rotasi secret) dan tidak dapat diselesaikan hanya dari kode.*
