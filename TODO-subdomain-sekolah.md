# TODO — Sistem Subdomain Sekolah (LerniaLMS)

> Pendekatan bertahap. Centang tiap selesai + verifikasi sebelum lanjut.
> Arsitektur: `lernialms.com` (marketing + login SUPERADMIN/ADMIN + `/app` + `/sys-admin`),
> `<slug>.lernialms.com` (landing sekolah + login TEACHER/STUDENT + dashboard `/teacher`,`/student`).
> Isolasi data: `TenantGuard` (BE) + `middleware.ts` (FE). Infra: VPS + Cloudflare (wildcard SSL).

## ATURAN WAJIB (semua tahap)
- [ ] **Bahasa**: semua kode, komentar, pesan error, string UI, metadata, Swagger → **Bahasa Inggris**.
- [ ] **CSS konsisten**: reuse komponen & utilitas Tailwind yang sudah ada (Header/Footer/AuthLayout, token warna `brand`/`line`/`mute`/`alt`, kelas `btn btn-o`, dll). Jangan buat style baru yang menyimpang; ikuti pola file tetangga.

## TAHAP 1 — Fondasi Backend (isolasi & data publik)
- [x] `apps/api/src/common/guards/tenant.guard.ts` (baru): baca `x-school-slug`, lookup sekolah,
      SUPERADMIN lolos, TEACHER/STUDENT wajib `user.schoolId === school.id` else 403.
- [x] Daftar `TenantGuard` global di `apps/api/src/app.module.ts` (setelah `RolesGuard`).
- [x] `GET /public/schools/:slug` (`@Public`) di `public-schools.controller.ts` + `schools.service.ts publicBySlug()`
      → `{ name, slug, logoUrl, themeColor, heroText, footerText, contactEmail, contactPhone, address }` dari `SchoolSetting`.
- [x] Validasi sumber login di `auth.service.ts login()`: subdomain→TEACHER/STUDENT (+ cek slug), main→SUPERADMIN/ADMIN, mismatch→403.
- [x] Verifikasi TAHAP 1: `pnpm --filter @lernialms/api typecheck` lulus.

## TAHAP 2 — Fondasi Frontend (routing subdomain)
- [x] `apps/web/src/middleware.ts` (baru): parse `Host`, set header `x-school-slug` + cookie `school_slug`,
      tenant izinkan `/teacher/*`,`/student/*`; blokir `/app`,`/sys-admin`,`/login`,dll → redirect `/`.
      `matcher` kecualikan `_next`,`api`,file statis. `NEXT_PUBLIC_BASE_DOMAIN` (default `lernialms.com`).
- [x] `request()` & `getCsrfToken()` di `apps/web/src/lib/api.ts`: kirim header `x-school-slug`
      (helper `getSchoolSlug()` baca cookie `school_slug` / hostname).
- [x] Verifikasi TAHAP 2: `pnpm --filter @lernialms/web typecheck` lulus.

## TAHAP 3 — Landing & Login Tenant
- [x] `apps/web/src/components/landing/SchoolLanding.tsx` (baru): reuse Header/Footer style + `band b-hero`,
      logo + hero nama sekolah + 2 tombol (Teacher/Student login) + footer kontak. SSR fetch `/public/schools/:slug`.
- [x] `apps/web/src/app/page.tsx`: baca `x-school-slug` → render `SchoolLanding` bila tenant, else homepage.
- [x] `apps/web/src/app/teacher/login/page.tsx` & `.../student/login/page.tsx` (baru): reuse `AuthLayout` + `LoginForm mode="tenant"` + `roleHint`.
- [x] Verifikasi TAHAP 3: `pnpm --filter @lernialms/web typecheck` lulus.

## TAHAP 4 — Login Form & Branding Admin
- [x] `apps/web/src/components/auth/LoginForm.tsx`: prop `mode?: "admin"|"tenant"`, `roleHint?`;
      tenant sembunyikan "Register school", tampilkan link ke portal peran lain.
- [x] `apps/web/src/components/dashboard/SchoolBrandingPage.tsx` (baru) + `app/app/school-site/page.tsx`:
      upload logo (`uploadsApi`), theme color, hero, footer → `settingsApi.upsert` (key `logoUrl`/`themeColor`/`heroText`/`footerText`).
      Link sidebar "School portal" di `data/dashboard.ts`.
- [x] Login tolak teacher/student dari main site dengan pesan `Please login to your school domain https://<slug>.<domain>`
      (`auth.service.ts` + env `SCHOOL_PORTAL_DOMAIN`).
- [x] Verifikasi TAHAP 4: typecheck web+api lulus.
- [ ] Verifikasi TAHAP 4: typecheck + simpan/baca branding.

## TAHAP 5 — Verifikasi Akhir & Infra
- [ ] `pnpm --filter @lernialms/web typecheck` & `@lernialms/api typecheck` lulus.
- [ ] Uji isolasi: token guru `school` akses subdomain lain → 403.
- [ ] CORS `https://lernialms.com,https://*.lernialms.com` + `credentials:true` (`main.ts`).
- [ ] `trust proxy` sesuai (Cloudflare+nginx = 2 hop) agar rate-limit pakai IP asli.
- [ ] Checklist deploy VPS: DNS wildcard proxied, nginx `server_name *.lernialms.com` + `real_ip` CF,
      Origin CA (Full Strict), Next.js standalone.