# Project Change Language — Rencana Integrasi Dua Bahasa (ID / EN)

**Status:** persiapan (belum ada perubahan kode)
**Tanggal:** 8 Desember 2026
**Ruang lingkup:** `apps/web` (Next.js 16), `apps/api` (NestJS), `packages/shared`, Prisma, email transaksional, PDF/Excel export.
**Bahasa utama:** Indonesia (`id`) — default untuk semua pengguna dan pengunjung baru.
**Bahasa kedua:** Inggris (`en`).

---

## 1. Keputusan Final

| Hal | Keputusan |
| --- | --- |
| Bahasa default | `id` (Indonesia) |
| Bahasa sekunder | `en` (Inggris) |
| Pilihan bahasa user login | Disimpan di **akun** (`users.preferredLocale`), bukan `localStorage` |
| Pilihan bahasa guest (belum login) | Disimpan di **`localStorage`** (`lernia.locale`) |
| Mekanisme SSR | Cookie `NEXT_LOCALE` sebagai **cermin** locale aktif, bukan sumber kebenaran |
| Prioritas locale | Akun → `localStorage` (guest) → cookie → default `id` |
| Perubahan bahasa | Langsung di UI, lalu disimpan ke akun (login) atau `localStorage` (guest) |
| URL | Tidak memakai prefix `/en` `/id` pada fase ini (alasan di §5.2) |
| Library | `next-intl` 4.14+ (mode cookie / tanpa i18n routing) |
| Zona waktu format | `Asia/Jakarta` (dipin agar tidak hydration mismatch) |
| Mata uang | Tetap IDR; symbol `Rp` di kedua bahasa |

**Catatan penting soal "local":** untuk user yang sudah login, locale **tidak ditulis ke `localStorage`**. Cookie `NEXT_LOCALE` hanya dipakai agar server bisa merender bahasa yang benar sejak request pertama (mencegah flash dan agar metadata/HTML `lang` benar). Sumber kebenaran tetap akun. Untuk guest, `localStorage` adalah penyimpanan utama dan cookie hanya salinannya untuk SSR.

---

## 2. Ringkasan Audit UI Saat Ini

| Area | Jumlah route | File utama | Kondisi teks |
| --- | ---: | --- | --- |
| Marketing publik | 28 | `apps/web/src/app/**/page.tsx`, `components/landing/*` | Hardcoded EN di JSX + metadata |
| Auth | 6 | `components/auth/*Form.tsx`, `Fields.tsx`, `AuthLayout.tsx` | Hardcoded EN, error dari API EN |
| Admin | 24 | `app/app/*`, `components/dashboard/Admin*.tsx`, `AdminPages.tsx` (2.403 baris) | ±90% hardcoded EN |
| Teacher | 15 | `app/teacher/*`, `TeacherPages.tsx` (1.666), `TeacherClassWorkspace.tsx` (1.144) | ±90% hardcoded EN |
| Student | 15 | `app/student/*`, `StudentPages.tsx` (2.235), `StudentClassHub.tsx` | ±90% hardcoded EN |
| Superadmin | 10 | `app/sys-admin/*`, `SysAdminPages.tsx` (2.145), `SysAdminCustomPricing.tsx` (1.586) | ±90% hardcoded EN |
| Shared UI | — | `DashboardShell`, `PageKit`, `Primitives`, `Toast`, `ConfirmModal`, `FormModal`, `SearchModal`, `NotificationsBell` | Label, aria, placeholder EN |
| Data statis | — | `data/landing.ts` (98 string), `data/dashboard.ts` (188 string) | EN |
| Export | — | `lib/reportExport.ts`, `lib/invoicePdf.ts`, `lib/studentImport.ts` | Label EN |
| API | — | `mail.service.ts` (4 template), notifikasi di banyak service, DTO validation | EN |

Angka pendukung:
- 156 file `.tsx`, 52 di antaranya `"use client"`.
- 92 `page.tsx`, 49 komponen halaman dashboard yang diekspor.
- 95 `placeholder=`, 46 `aria-label=`, 354 pemanggilan `setError` / `setNotice` / `toast.*`.
- 8 definisi `rupiah()` terpisah, 26 `toLocaleDateString`, 26 `toLocaleString`, 1 `toLocaleTimeString`.
- `layout.tsx` masih `<html lang="en">`; belum ada dependency i18n.
- `User` belum punya field locale; `PATCH /auth/me` sudah tersedia.

---

## 3. Arsitektur Target

```
┌──────────────────────────────────────────────────────────────────┐
│ Pengguna memilih bahasa di Language Switcher                     │
└───────────────┬───────────────────────────────┬──────────────────┘
                │ login                         │ guest
                ▼                               ▼
   PATCH /auth/me {preferredLocale}     localStorage["lernia.locale"]
   users.preferredLocale                (sumber kebenaran guest)
                │                               │
                └──────────────┬────────────────┘
                               ▼
                 set cookie NEXT_LOCALE (cermin SSR)
                               ▼
                 I18nProvider: locale state + messages
                               ▼
                 document.documentElement.lang = locale
                               ▼
                 router.refresh() → server components & metadata
```

### 3.1 Urutan resolusi locale

Saat aplikasi dimuat:

1. **Server (SSR):** baca cookie `NEXT_LOCALE`. Valid → pakai; tidak ada/invalid → `id`.
2. **Client setelah `AuthProvider.ready`:**
   - Jika ada `user` → `user.preferredLocale` adalah otoritatif. Jika berbeda dengan locale aktif, terapkan + tulis cookie + `router.refresh()`.
   - Jika tidak ada user → baca `localStorage["lernia.locale"]`. Jika valid dan berbeda, terapkan + tulis cookie + `router.refresh()`.
3. Jika keduanya kosong → `id`.

### 3.2 Alur guest mengubah bahasa

1. `setLocale(next)` → update state provider, `document.documentElement.lang`, dan cookie.
2. `localStorage.setItem("lernia.locale", next)`.
3. `router.refresh()` untuk menyegarkan server components/metadata.
4. **Tidak** memanggil API.

### 3.3 Alur user login mengubah bahasa

1. `setLocale(next)` (optimistic) + cookie.
2. `ensureCsrfToken()` lalu `authApi.updateMe(token, { preferredLocale: next }, csrf)`.
3. `updateUser(response)` agar cache sesi (`sessionStorage["lernia.user"]`) ikut berubah.
4. **Tidak** menulis `localStorage`.
5. Jika API gagal: tetap tampilkan bahasa baru di sesi ini, tampilkan toast error, dan tandai preferensi belum tersimpan (akan kembali ke locale akun saat login berikutnya). Sediakan tombol coba lagi.
6. `router.refresh()`.

### 3.4 Alur login / refresh / register

- Response `AuthSession.user` sekarang membawa `preferredLocale`.
- Setelah `applySession`, jalankan sinkronisasi: jika `user.preferredLocale !== locale aktif`, terapkan + cookie + `router.refresh()` sekali (guard dengan `useRef` per `user.id` agar tidak loop).
- **Register:** user baru default `id`. Disarankan tetap mengirim locale guest yang sedang aktif di payload register agar pilihan pengunjung tidak hilang. Ini opsional dan perlu keputusan (§12).
- **Logout:** sesi dihapus. Perilaku locale setelah logout perlu keputusan (§12): rekomendasi saya, jika `localStorage["lernia.locale"]` ada maka pulihkan; jika tidak, pertahankan locale saat ini lalu simpan sebagai preferensi guest.

### 3.5 Cookie

| Atribut | Nilai |
| --- | --- |
| Nama | `NEXT_LOCALE` (default next-intl, dipakai juga oleh helper) |
| Value | `id` / `en` |
| Path | `/` |
| Max-Age | 1 tahun (31.536.000 detik) |
| SameSite | `Lax` |
| Secure | Ya di production |
| HttpOnly | Tidak (harus bisa ditulis client) |

Catatan: cookie bersifat per-host. Cookie di `lernialms.com` tidak otomatis berlaku di `smp2.lernialms.com`. Untuk user login, sinkronisasi akun menutup celah ini. Guest di subdomain sekolah memakai locale lokal host tersebut (default `id`).

---

## 4. Prasyarat

- [ ] Setujui dokumen ini dan keputusan di §1.
- [ ] Pastikan tidak ada perubahan copy besar di branch lain selama fase migrasi (hindari konflik).
- [ ] Tentukan penanggung jawab copy `id` dan `en`.
- [ ] Siapkan glosarium istilah (§8.5) agar konsisten.
- [ ] Siapkan akses untuk menjalankan migrasi Prisma di environment dev/staging.
- [ ] Pastikan pipeline `pnpm typecheck`, `pnpm --filter @lernialms/api test`, `pnpm -w lint` hijau sebelum mulai.
- [ ] Backup database staging sebelum migrasi additive.

---

## 5. Fondasi Teknis

### 5.1 Dependency

```bash
pnpm --filter @lernialms/web add next-intl
```

Versi yang dipakai harus mendukung Next.js 16 App Router dan React Server Components (`next-intl` 4.14+). Verifikasi saat instalasi.

> Next 16 mengganti `middleware.ts` menjadi `proxy.ts` untuk API baru. Mode cookie **tidak memerlukan middleware baru**, jadi `apps/web/src/middleware.ts` (tenant subdomain) tidak perlu disentuh pada fase ini.

### 5.2 Mengapa tanpa prefix URL

- `apps/web/src/app/[slug]/page.tsx` adalah catch-all satu segmen; route `/en` akan bentrok.
- `middleware.ts` mengunci area tenant (`/teacher`, `/student`) dan memblokir `/app`, `/sys-admin`, `/login`, dll. di subdomain sekolah.
- Redirect auth memakai `next=` yang harus tetap valid.
- Menambah prefix berarti memindahkan hampir semua route ke `app/[locale]/...` dan menulis ulang aturan tenant — risiko besar tanpa manfaat langsung untuk aplikasi dashboard.

Trade-off: SEO hanya satu bahasa per URL. Jika nanti marketing butuh SEO dua bahasa, tambahkan prefix **khusus grup marketing** (mis. `app/(marketing)/[locale]/...`) dengan rewrite, tanpa menyentuh dashboard. Itu fase terpisah.

### 5.3 Konsekuensi rendering

`getRequestConfig` membaca cookie → route menjadi dynamic. Ini wajar untuk aplikasi ber-login, tetapi halaman marketing kehilangan static optimization/CDN cache. Mitigasi:
- Terima dynamic rendering pada fase awal.
- Jika performa marketing menurun, pisahkan marketing ke route group dengan locale di URL dan `generateStaticParams`.
- Ukur dengan `next build` sebelum/sesudah; jangan mengklaim dampak tanpa data.

### 5.4 Struktur file baru

```
apps/web/
├── messages/
│   ├── id.json
│   └── en.json
├── next.config.ts                  # tambah createNextIntlPlugin()
└── src/
    ├── i18n/
    │   ├── config.ts               # locales, defaultLocale, cookie, metadata
    │   └── request.ts              # getRequestConfig + cookies()
    ├── components/i18n/
    │   ├── I18nProvider.tsx        # state locale + NextIntlClientProvider
    │   ├── LocaleAccountSync.tsx   # sinkron akun/localStorage
    │   ├── LocaleSwitcher.tsx      # dropdown ID/EN
    │   └── useLocalePreference.ts  # hook setLocale
    ├── lib/format.ts               # tanggal, angka, mata uang, relative time
    └── app/layout.tsx              # <html lang={locale}>
```

---

## 6. TODO LIST LENGKAP

Legenda prioritas: **P0** = wajib sebelum switcher dirilis, **P1** = wajib sebelum dianggap selesai, **P2** = penyempurnaan.

### FASE 0 — Fondasi & keputusan (P0)

- [ ] Install `next-intl` dan jalankan `pnpm --filter @lernialms/web typecheck`.
- [ ] Buat `src/i18n/config.ts`:
  - [ ] `locales = ["id", "en"]`
  - [ ] `defaultLocale = "id"`
  - [ ] `localeCookie = "NEXT_LOCALE"`
  - [ ] helper `isLocale(value)`
  - [ ] label switcher: `id → "Indonesia (ID)"`, `en → "English (EN)"`
- [ ] Buat `src/i18n/request.ts` (baca cookie, fallback `id`, `timeZone: "Asia/Jakarta"`).
- [ ] Update `apps/web/next.config.ts` dengan `createNextIntlPlugin()`.
- [ ] Buat `messages/id.json` dan `messages/en.json` dengan namespace awal:
  `common`, `nav`, `auth`, `landing`, `admin`, `teacher`, `student`, `sysadmin`, `status`, `errors`, `export`.
- [ ] Ganti `metadata` statis di `app/layout.tsx` menjadi `generateMetadata` yang membaca locale (title/description default).
- [ ] Ubah `<html lang="en">` menjadi `<html lang={locale}>`.
- [ ] Bungkus children dengan provider i18n di `layout.tsx`.
- [ ] Pastikan `pnpm --filter @lernialms/web build` sukses sebelum lanjut.

**Acceptance:** halaman kosong/dummy bisa menampilkan satu string dari `messages/id.json` dan `messages/en.json`; `view-source` menunjukkan `lang="id"` secara default.

---

### FASE 1 — Backend: field locale akun & API (P0)

#### 1.1 Prisma

- [ ] Tambah enum dan field di `apps/api/prisma/schema.prisma`:

```prisma
enum UiLocale {
  id
  en
}

model User {
  // ...
  preferredLocale UiLocale @default(id)
}
```

- [ ] Buat migrasi additive:
  `pnpm --filter @lernialms/api exec prisma migrate dev --name add_user_preferred_locale`
- [ ] Pastikan migrasi aman untuk baris lama (default `id`).
- [ ] Update `apps/api/prisma/seed.ts` bila perlu (akun seed tetap `id` atau eksplisit).
- [ ] Jalankan `pnpm --filter @lernialms/api prisma:generate`.

#### 1.2 Shared type

- [ ] `packages/shared/src/index.ts` → `UserProfile`:

```ts
export type UiLocale = "id" | "en";

export type UserProfile = {
  // ...
  preferredLocale?: UiLocale;
};
```

- [ ] Build `packages/shared` agar `dist` ikut ter-update.

#### 1.3 Auth mapper & DTO

- [ ] `apps/api/src/modules/auth/auth.mapper.ts` → tambahkan:

```ts
preferredLocale: (user as any).preferredLocale ?? "id",
```

- [ ] `apps/api/src/modules/auth/dto/update-profile.dto.ts`:

```ts
@ApiPropertyOptional({ enum: ["id", "en"] })
@IsOptional()
@IsIn(["id", "en"])
preferredLocale?: "id" | "en";
```

- [ ] `apps/api/src/modules/auth/auth.service.ts` → `updateProfile()`:

```ts
if (dto.preferredLocale !== undefined) {
  data.preferredLocale = dto.preferredLocale;
}
```

- [ ] Pastikan `me()`, `login()`, `refresh()`, `register()` semuanya memakai mapper sehingga field otomatis ikut.
- [ ] `updateProfile` mengembalikan `UserProfile` terbaru (sudah begitu).
- [ ] Tambahkan test: update locale → `GET /auth/me` mengembalikan locale baru; nilai invalid ditolak 400.

#### 1.4 Register (opsional, rekomendasi)

- [ ] `RegisterDto` tambah `preferredLocale?: "id" | "en"` (default `id`).
- [ ] `AuthService.register` set `preferredLocale: dto.preferredLocale ?? "id"`.

**Acceptance:** `PATCH /v1/auth/me` dengan `{"preferredLocale":"en"}` mengembalikan user dengan `preferredLocale: "en"`; `GET /v1/auth/me` konsisten; akun lama otomatis `id`.

---

### FASE 2 — Frontend: core i18n & provider (P0)

- [ ] Buat `apps/web/src/i18n/config.ts`.
- [ ] Buat `apps/web/src/i18n/request.ts`.
- [ ] Buat `apps/web/src/components/i18n/I18nProvider.tsx`:
  - [ ] Terima `initialLocale` + `initialMessages` dari server.
  - [ ] Simpan `locale` & `messages` di state.
  - [ ] `setLocale(next)`:
    - [ ] muat messages via loader statis (`{ id: () => import(...), en: () => import(...) }`, bukan template literal dinamis).
    - [ ] set cookie `NEXT_LOCALE`.
    - [ ] set `document.documentElement.lang`.
    - [ ] update state.
  - [ ] Render `NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jakarta"`.
- [ ] Buat hook `useLocalePreference()` untuk membaca/mengubah locale.
- [ ] Jangan memuat kedua bahasa sekaligus jika ukuran messages besar; gunakan dynamic import untuk bahasa non-aktif.
- [ ] Update `app/layout.tsx`:

```tsx
import { getLocale, getMessages } from "next-intl/server";
import { I18nProvider } from "@/components/i18n/I18nProvider";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body>
        <AuthProvider>
          <ToastProvider>
            <I18nProvider initialLocale={locale} initialMessages={messages}>
              {children}
              <PWA />
            </I18nProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
```

- [ ] Pastikan `metadataBase`, title template, dan description default diterjemahkan.
- [ ] Tambahkan `generateMetadata` root yang memakai locale.

**Acceptance:** tidak ada warning hydration; ganti cookie manual → reload → bahasa berubah; `<html lang>` sesuai.

---

### FASE 3 — Language switcher & persistensi (P0)

- [ ] Buat `LocaleSwitcher.tsx` (dropdown dua opsi, ikon globe, aksesibel):
  - [ ] `aria-label` diterjemahkan.
  - [ ] Menampilkan locale aktif.
  - [ ] Menutup saat klik di luar / Escape.
- [ ] Tempatkan switcher di:
  - [ ] `components/landing/Header.tsx` (publik, dekat tombol Sign in/Try free).
  - [ ] `components/dashboard/DashboardShell.tsx` (header, dekat notifikasi).
  - [ ] `components/auth/AuthLayout.tsx` (kanan atas atau bawah form, agar bisa ganti sebelum login).
  - [ ] Halaman login tenant `/teacher/login` dan `/student/login` otomatis ikut `AuthLayout`.
- [ ] Implementasi persistensi guest:
  - [ ] `localStorage.setItem("lernia.locale", next)`.
  - [ ] cookie `NEXT_LOCALE`.
- [ ] Implementasi persistensi login:
  - [ ] `authApi.updateMe(token, { preferredLocale: next }, csrf)`.
  - [ ] `updateUser(updated)`.
  - [ ] **Tidak** menulis `localStorage`.
- [ ] Buat `LocaleAccountSync.tsx` di dalam `AuthProvider`:
  - [ ] Tunggu `ready`.
  - [ ] Jika `user`: bandingkan `user.preferredLocale` dengan locale aktif; sinkron sekali per `user.id`.
  - [ ] Jika guest: bandingkan `localStorage["lernia.locale"]` dengan locale aktif; sinkron sekali.
  - [ ] Hindari infinite loop dengan `useRef`.
- [ ] Update `AuthProvider` (`lib/auth.tsx`) bila perlu:
  - [ ] Pastikan `applySession` menyimpan `preferredLocale` (otomatis karena objek user).
  - [ ] Pastikan `updateUser` menulis ulang cache `sessionStorage`.
  - [ ] Jangan menyimpan locale ke `localStorage` di provider.
- [ ] Update `lib/api.ts`:
  - [ ] Tipe body `authApi.updateMe`: tambah `preferredLocale?: "id" | "en"`.
  - [ ] (Opsional) `authApi.register` menerima `preferredLocale`.
- [ ] Tambahkan toast error yang diterjemahkan jika penyimpanan ke akun gagal.
- [ ] Sinkron antar-tab:
  - [ ] Dengarkan event `storage` untuk key `lernia.locale` (guest) dan terapkan.
  - [ ] Untuk user login, preferensi akun menang; cukup refresh saat fokus kembali (opsional).

**Acceptance matriks:**

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Guest ganti ke `en`, reload | Tetap `en` |
| Guest ganti ke `en`, lalu login akun ber-locale `id` | UI menjadi `id` (akun menang) |
| User login ganti ke `en`, logout, login lagi | UI `en` (tersimpan di akun) |
| User login ganti ke `en`, cek DevTools → Application → Local Storage | **Tidak ada** penulisan `lernia.locale` |
| Guest ganti ke `en`, cek akun di perangkat lain | Tidak berubah (memang hanya guest) |
| User login ganti di perangkat A, buka perangkat B | `en` setelah sesi dimuat |
| User login di subdomain sekolah | Locale akun diterapkan (cookie host baru) |

---

### FASE 4 — Shared UI & auth (P0)

- [ ] `components/dashboard/DashboardShell.tsx`:
  - [ ] `roleLabel` (dari pemanggil) → key terjemahan.
  - [ ] `eyebrow`, `title`, `subtitle` → key/terjemahan di wrapper.
  - [ ] aria-label: "Close menu", "Open menu", "Expand sidebar", "Collapse sidebar", "Search", "Sign out".
  - [ ] Placeholder search: "Search students, classes, materials…".
  - [ ] Tooltip/title.
- [ ] `components/dashboard/RoleDashboardPage.tsx`: label role & eyebrow.
- [ ] `components/dashboard/PageKit.tsx`: `ActionButton`, `EmptyHint`, `PasswordField` (Show/Hide password), `Pager` ("No results"), `RowActions` (title edit/delete/reset), `Tabs`.
- [ ] `components/dashboard/Primitives.tsx`: aria "Progress", label donut/legend.
- [ ] `components/dashboard/SearchModal.tsx`: group labels, placeholder, empty/loading/error, footer hint.
- [ ] `components/dashboard/NotificationsBell.tsx`: "Notifications", "Mark all read", "No notifications yet.", "from {name}", "Showing {n} latest", "Show all notifications".
- [ ] `components/dashboard/NotificationsPage.tsx`.
- [ ] `components/dashboard/EmailDeliveryBanner.tsx`.
- [ ] `components/ui/Toast.tsx`: aria "Dismiss notification", "Notifications".
- [ ] `components/ui/ConfirmModal.tsx`: default "Confirm", "Cancel", "Processing…", "Close dialog".
- [ ] `components/ui/FormModal.tsx`: default "Cancel", "Save", "Saving…", "Back", "Close".
- [ ] `components/ui/PWA.tsx`: teks install/offline jika ada.
- [ ] `components/auth/Fields.tsx`: show/hide password, hint.
- [ ] `components/auth/AuthLayout.tsx`: headline, description, 3 highlights, "Back to home", copyright.
- [ ] `components/auth/LoginForm.tsx`, `RegisterForm.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`, `VerifyEmailForm.tsx`: semua label, placeholder, status, error fallback.
- [ ] `components/auth/AuthLoading.tsx`.
- [ ] `lib/redirect.ts`: tidak ada teks UI; pastikan redirect tetap valid.
- [ ] `app/not-found.tsx`: 404.
- [ ] `app/login`, `app/register`, `app/forgot-password`, `app/reset-password`, `app/verify-email`, `app/teacher/login`, `app/student/login`: title/description/footer.

**Acceptance:** tidak ada string EN yang terlihat di shell, modal, toast, auth flow saat locale `id`; error API masih bisa EN (ditangani Fase 11).

---

### FASE 5 — Marketing, landing, legal (P1)

- [ ] `data/landing.ts`:
  - [ ] Ubah `NavGroup`, `Role`, `Faq`, `Lesson` agar menyimpan key, bukan teks.
  - [ ] Sediakan `getLandingContent(t)` atau `useLandingContent()`.
  - [ ] Pastikan `href` tidak berubah.
- [ ] `components/landing/Header.tsx`: banner pengembangan, menu, "Sign in", "Try free", aria.
- [ ] `Hero.tsx` (headline, subheadline, CTA, badge, preview dashboard).
- [ ] `Features.tsx` (semua judul/deskripsi + contoh pengumuman).
- [ ] `Roles.tsx` (judul, deskripsi, path contoh, perks).
- [ ] `Pricing.tsx` (intro, error/loading/empty, "Custom Pricing", "Recommended", "Discount", "Subtotal/Discount/Tax/Total", "per student / month", "Free forever", "Choose {plan}", "Try Now!", aria carousel, "Go to page n").
- [ ] `Faq.tsx` (judul + Q/A).
- [ ] `Quote.tsx`.
- [ ] `Cta.tsx`.
- [ ] `Footer.tsx` (kolom Product/Company/Resources/Legal, deskripsi, "Need help?", copyright, Terms/Privacy/Support).
- [ ] `ContactForm.tsx` (semua label, subject, status, honeypot aria) dan **pisahkan `value` dari `label`** subject.
- [ ] `SchoolLanding.tsx` (fallback "School not found", label tombol login, fitur, footer default) — **jangan terjemahkan konten sekolah dari API**.
- [ ] Halaman marketing:
  - [ ] `app/page.tsx` (termasuk baris "Trusted by schools…").
  - [ ] `app/price/page.tsx`.
  - [ ] `app/about`, `why-lernia`, `what-is-lernia`, `roadmap`, `careers`, `blog`, `help`, `contact`, `partners`, `press`, `community`, `documentation`, `status`, `security`.
  - [ ] `terms`, `privacy`, `cookie-policy`, `gdpr` — perlu review legal; jangan mesin-terjemahkan tanpa persetujuan.
  - [ ] `app/[slug]/page.tsx` (fallback + info pages).
  - [ ] `app/custom-pricing/page.tsx` (form panjang, state sukses, kode permintaan).
- [ ] `metadata` + `generateMetadata` setiap halaman marketing (title & description).
- [ ] `landingpage.html` (jika masih dipakai) — putuskan: hapus, atau biarkan sebagai aset statis. Jangan sinkronkan manual.

**Acceptance:** seluruh landing `id` natural dan tidak ada sisa EN; metadata berbahasa sesuai locale; FAQ tampil benar.

---

### FASE 6 — Admin (P1)

- [ ] `app/app/**` wrapper: title/subtitle + metadata (24 route).
- [ ] `components/dashboard/AdminDashboard.tsx`: stat, portal, profil, invoice, plan card, tabel kelas, aktivitas.
- [ ] `AdminPages.tsx` (8 halaman):
  - [ ] `AdminAttendancePage` (termasuk label status `PRESENT/LATE/ABSENT/EXCUSED`).
  - [ ] `AdminAnnouncementsPage` (audience labels).
  - [ ] `AdminAnalyticsPage`.
  - [ ] `AdminCustomPricingPage`.
  - [ ] `AdminProfilePage`.
  - [ ] `AdminSettingsPage`.
  - [ ] `AdminPlanPage` (plan comparison, kode, invoice summary).
  - [ ] `AdminPaymentsPage` (status mapping, filter tab, tabel).
- [ ] `AdminClassesPage.tsx`.
- [ ] `AdminStudentsPage.tsx` (form, bulk import, filter, modal reset/resend).
- [ ] `AdminStudentDetailPage.tsx`.
- [ ] `AdminTeachersPage.tsx` (termasuk assign classes).
- [ ] `AdminCoursesPage.tsx` (kurikulum, upload, preview materi).
- [ ] `AdminQuizzesPage.tsx`.
- [ ] `AdminQuizDetailPage.tsx` (tipe soal, rubrik, jawaban).
- [ ] `AdminInvoicePage.tsx`.
- [ ] `AdminPlanSidebarCard.tsx`.
- [ ] `ReportDownloadModal.tsx` (title, label, filename).
- [ ] `ClassBoard.tsx`, `ClassDayView.tsx` (dipakai admin/teacher).
- [ ] `lib/studentImport.ts`: header Excel, template, pesan error.
- [ ] `lib/reportExport.ts`: semua label laporan, judul PDF, kolom, ringkasan.
- [ ] `lib/invoicePdf.ts`: label invoice, status, catatan kaki.

**Acceptance:** tidak ada label EN di alur admin saat `id`; export PDF/Excel mengikuti locale; status tampil sebagai label, bukan enum mentah.

---

### FASE 7 — Teacher (P1)

- [ ] `app/teacher/**` wrapper + metadata (15 route).
- [ ] `TeacherDashboard.tsx`.
- [ ] `TeacherPages.tsx` (10 halaman):
  - [ ] courses, course create, quizzes, grading, reports, schedule, attendance, announcements, students, analytics.
  - [ ] Form, empty state, toast, konfirmasi.
- [ ] `TeacherClassesPage.tsx`.
- [ ] `TeacherClassWorkspace.tsx` (workspace kelas, board, attendance, materi).
- [ ] `TeacherClassWorkspace` tab labels & aksi.
- [ ] `ClassBoard.tsx` dan `ClassDayView.tsx` (bagian guru).
- [ ] `ReportDownloadModal` & `reportExport` (sudah di Fase 6, pastikan guru memakai label sama).

**Acceptance:** guru dapat menyelesaikan alur buat kursus → kuis → absensi → nilai tanpa melihat EN saat locale `id`.

---

### FASE 8 — Student (P1)

- [ ] `app/student/**` wrapper + metadata (15 route).
- [ ] `StudentDashboard.tsx`:
  - [ ] Sapaan, stat, deadline relatif ("Due in n days", "overdue") → `Intl.RelativeTimeFormat`/ICU plural.
  - [ ] Format tanggal.
- [ ] `StudentPages.tsx` (10 halaman):
  - [ ] courses, course detail, assignments, submit assignment, quizzes, take quiz (timer, navigasi soal, konfirmasi submit), schedule, grades, certificates, announcements, profile.
- [ ] `StudentClassHub.tsx` (classes, workspace, classmates, today).
- [ ] `ClassDayView.tsx` (sisi siswa: attendance, daily activity).
- [ ] `lib/reportExport.ts` bila siswa bisa mengunduh sertifikat/rapor.
- [ ] `lib/invoicePdf.ts` bila siswa melihat invoice (jika ada).

**Acceptance:** siswa dapat mengerjakan kuis, submit tugas, melihat nilai & sertifikat; semua label `id`.

---

### FASE 9 — Superadmin (P1)

- [ ] `app/sys-admin/**` wrapper + metadata (10 route).
- [ ] `SuperadminDashboard.tsx`.
- [ ] `SysAdminPages.tsx` (7 halaman):
  - [ ] schools, users, plans, revenue, activity, health, settings.
  - [ ] Status mapping, metrik, filter, form.
- [ ] `SysAdminCustomPricing.tsx` (list + detail, timeline, counter-offer, status).
- [ ] `app/sys-admin/custom-pricing/[id]/page.tsx`.
- [ ] `AdminPlanSidebarCard`/plan labels yang dipakai lintas role.

**Acceptance:** seluruh alur superadmin berbahasa `id`; status & angka konsisten.

---

### FASE 10 — Format angka, tanggal, dan export (P1)

- [ ] Buat `src/lib/format.ts`:
  - [ ] `formatNumber(value, locale)`
  - [ ] `formatCurrency(value, locale)` → IDR, 0 desimal, simbol `Rp`.
  - [ ] `formatDate(value, locale)` → `8 Des 2026` / `Dec 8, 2026`.
  - [ ] `formatDateTime(value, locale)`
  - [ ] `formatRelativeDue(value, locale)`.
- [ ] Hapus 8 definisi `rupiah()` lokal; ganti dengan helper.
- [ ] Ganti 26 `toLocaleDateString` dan 26 `toLocaleString` agar memakai locale aktif.
- [ ] Hapus locale hardcoded (`"id-ID"`, `"en-GB"`).
- [ ] Pastikan `timeZone: "Asia/Jakarta"` konsisten server/client.
- [ ] Perbaiki plural manual (`course${n===1?"":"s"}`, `teacher(s)`, `day(s)`) → ICU:
  - [ ] `{count, plural, one {# kursus} other {# kursus}}` (ID)
  - [ ] `{count, plural, one {# course} other {# courses}}` (EN)
- [ ] `lib/reportExport.ts`: label & judul mengikuti locale; nama file tetap ASCII.
- [ ] `lib/invoicePdf.ts`: label & format tanggal/mata uang.
- [ ] `lib/studentImport.ts`: header kolom, contoh baris, pesan error.
- [ ] Cek font jsPDF untuk karakter Latin Indonesia (aman) dan pastikan tidak ada glyph hilang.

**Acceptance:** tidak ada tanggal/angka yang berubah format acak antar-render; tidak ada hydration warning terkait tanggal; export konsisten dengan locale.

---

### FASE 11 — API: error, email, notifikasi, konten dinamis (P2/P1)

#### 11.1 Pesan error API

- [ ] Inventaris pesan error di `apps/api/src/**` (DTO, service, guard).
- [ ] Pilih strategi:
  - [ ] **A (disarankan):** API mengembalikan `code` stabil + `message` default EN; web memetakan `code` → pesan `id`/`en`.
  - [ ] **B:** API membaca `Accept-Language`/`x-locale` dan menerjemahkan sendiri.
- [ ] Jika A: tambahkan `errorCode` pada response `ApiError` (web) dan map di `lib/api.ts`/`lib/errorMessages.ts`.
- [ ] Prioritaskan error yang sering terlihat: login, email sudah dipakai, password lemah, upload, akses ditolak, kuota plan, pembayaran.
- [ ] Jangan menerjemahkan pesan yang berasal dari library/DB mentah; ganti dengan pesan generik + log internal.

#### 11.2 Email transaksional

- [ ] `mail.service.ts`: tambah parameter `locale: "id" | "en"` pada:
  - [ ] `sendAccountCredentials`
  - [ ] `sendVerificationEmail`
  - [ ] `sendPasswordReset`
  - [ ] (kontak internal tetap `id`, atau kirim dua bahasa — keputusan)
- [ ] Buat `mail/messages.ts` dengan subject + body per locale.
- [ ] Saat mengirim, gunakan `user.preferredLocale` (tersedia setelah Fase 1).
- [ ] Update 4 template HTML + text content.
- [ ] Pastikan link, nama sekolah, dan role label diterjemahkan.
- [ ] Test kirim email `id` dan `en` di staging (Brevo).

#### 11.3 Notifikasi

- [ ] Notifikasi dibuat di banyak service: `attendance`, `assignments`, `announcements`, `board`, `classes`, `courses`, `enrollments`, `custom-pricing`, dll.
- [ ] Pilih strategi:
  - [ ] **A:** simpan `titleKey`/`bodyKey` + `params` JSON di tabel `notifications`, terjemahkan saat dibaca (paling skalabel, perlu migrasi).
  - [ ] **B:** terjemahkan saat pembuatan berdasarkan locale penerima (lebih cepat, tetapi `createMany` harus dikelompokkan per locale).
- [ ] Untuk fase awal, rekomendasi **B** dengan helper `notificationText(key, params, locale)`.
- [ ] `notifyRoles`/`notifyClass`/`notifySchoolRole`: ambil `preferredLocale` penerima, kelompokkan, buat per grup.
- [ ] Notifikasi lama tetap tampil apa adanya (tidak dimigrasi).
- [ ] `search.service.ts`: subtitle `"Class"`, `"Quiz"`, `"Assignment"`, `${role}`, `Rp...` → ikut locale user.
- [ ] `notifications` title/body di frontend hanya menampilkan data; pastikan tidak ada prefix EN tambahan (`from {name}`).

#### 11.4 Konten dari database

- [ ] Plan `name`/`features` (seed EN: Mini/Normal/Pro/Free Package):
  - [ ] Opsi 1: tabel `plan_translations(planId, locale, name, features)`.
  - [ ] Opsi 2: kolom JSON `translations` di `plans`.
  - [ ] Opsi 3: biarkan sebagai konten admin (tidak diterjemahkan).
  - [ ] Rekomendasi: opsi 1/2, mulai dari seed `id` + `en`; UI admin untuk edit menyusul.
- [ ] School branding (`title`, `description`, `heroText`, `footerText`) = konten tenant → **jangan** diterjemahkan otomatis.
- [ ] Course/lesson/quiz/assignment/announcement = konten guru → **jangan** diterjemahkan otomatis.
- [ ] Nama sekolah, nama orang, alamat, email → tidak diterjemahkan.
- [ ] `certificate` label & template PDF (jika ada) → ikut locale penerima.

**Acceptance:** setelah login sebagai user `id`, email dan notifikasi baru berbahasa Indonesia; konten guru tetap apa adanya.

---

### FASE 12 — QA, SEO, rollout (P1)

- [ ] Jalankan `pnpm typecheck`, `pnpm --filter @lernialms/api test`, `pnpm -w lint`, `pnpm --filter @lernialms/web build`.
- [ ] Audit otomatis sisa string EN:
  - [ ] `grep` JSX text & prop label.
  - [ ] cek `aria-label`, `placeholder`, `title`.
  - [ ] cek toast/error.
- [ ] Uji manual seluruh matriks di §9.
- [ ] Cek hydration: buka console di landing, auth, dashboard.
- [ ] Cek `view-source`: `lang`, title, description.
- [ ] Cek aksesibilitas: `lang` berubah, aria-label diterjemahkan, kontras tidak berubah.
- [ ] Cek performa: ukuran bundle messages; jika > ~100 KB per locale, pecah per namespace/route.
- [ ] Cek cache: pastikan tidak ada HTML `id` ter-cache untuk user `en` (Vary/Cookie, dynamic rendering).
- [ ] Siapkan feature flag `NEXT_PUBLIC_SHOW_LOCALE_SWITCHER` (default `false` sampai Fase 4 selesai) agar user tidak melihat UI setengah terjemahan.
- [ ] Siapkan rollback: flag switcher off, default tetap `id`; field DB additive tidak perlu dihapus.
- [ ] Dokumentasikan cara menambah bahasa ketiga (tambah kode di `locales`, file messages, label).

---

## 7. Spesifikasi Kode Ringkas

### 7.1 `src/i18n/config.ts`

```ts
export const locales = ["id", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "id";
export const localeCookie = "NEXT_LOCALE";
export const guestLocaleStorageKey = "lernia.locale";

export const localeLabels: Record<Locale, { label: string; short: string }> = {
  id: { label: "Indonesia", short: "ID" },
  en: { label: "English", short: "EN" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}
```

### 7.2 `src/i18n/request.ts`

```ts
import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { defaultLocale, isLocale, localeCookie } from "./config";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(localeCookie)?.value;
  const locale = isLocale(cookieLocale) ? cookieLocale : defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Asia/Jakarta",
  };
});
```

### 7.3 `next.config.ts`

```ts
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
```

### 7.4 `I18nProvider.tsx` (inti)

```tsx
"use client";

import { NextIntlClientProvider } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { localeCookie, type Locale } from "@/i18n/config";

const messageLoaders: Record<Locale, () => Promise<{ default: Record<string, unknown> }>> = {
  id: () => import("../../../messages/id.json"),
  en: () => import("../../../messages/en.json"),
};

type LocaleContextValue = {
  locale: Locale;
  setLocale: (next: Locale) => Promise<void>;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  initialMessages,
  children,
}: {
  initialLocale: Locale;
  initialMessages: Record<string, unknown>;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [messages, setMessages] = useState(initialMessages);

  const setLocale = useCallback(async (next: Locale) => {
    if (next === locale) return;

    const mod = await messageLoaders[next]();
    setMessages(mod.default);
    setLocaleState(next);

    // Cermin untuk SSR; sumber kebenaran tetap akun/localStorage.
    document.cookie = `${localeCookie}=${next}; path=/; max-age=31536000; samesite=lax${
      process.env.NODE_ENV === "production" ? "; secure" : ""
    }`;
    document.documentElement.lang = next;
  }, [locale]);

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  return (
    <LocaleContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Jakarta">
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}

export function useLocalePreference(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocalePreference must be used inside I18nProvider");
  return ctx;
}
```

### 7.5 `LocaleAccountSync.tsx` (inti)

```tsx
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/lib/auth";
import { guestLocaleStorageKey, resolveLocale } from "@/i18n/config";
import { useLocalePreference } from "./I18nProvider";

export function LocaleAccountSync() {
  const { user, ready } = useAuth();
  const { locale, setLocale } = useLocalePreference();
  const router = useRouter();
  const syncedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return;

    if (user) {
      if (syncedFor.current === user.id) return;
      syncedFor.current = user.id;

      const accountLocale = resolveLocale(user.preferredLocale);
      if (accountLocale !== locale) {
        void setLocale(accountLocale).then(() => router.refresh());
      }
      return;
    }

    syncedFor.current = null;
    const guestLocale = resolveLocale(localStorage.getItem(guestLocaleStorageKey));
    if (guestLocale !== locale) {
      void setLocale(guestLocale).then(() => router.refresh());
    }
  }, [ready, user, locale, setLocale, router]);

  return null;
}
```

> `resolveLocale(null)` mengembalikan `id`. Artinya guest tanpa preferensi akan dianggap `id` dan tidak memicu perubahan. Pastikan perilaku ini sesuai jika cookie sudah `en` tetapi `localStorage` kosong: `resolveLocale(null)` = `id` akan menimpa `en`. Untuk mencegahnya, pada guest gunakan hanya nilai yang benar-benar ada:

```ts
const stored = localStorage.getItem(guestLocaleStorageKey);
if (isLocale(stored) && stored !== locale) {
  void setLocale(stored).then(() => router.refresh());
}
```

Gunakan versi `isLocale` ini di implementasi final.

### 7.6 `LocaleSwitcher.tsx` (inti)

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { LocaleSwitcher as Base } from "@/components/i18n/LocaleSwitcher"; // komponen dropdown
import { useAuth } from "@/lib/auth";
import { authApi, ensureCsrfToken } from "@/lib/api";
import { guestLocaleStorageKey, locales, type Locale } from "@/i18n/config";
import { useLocalePreference } from "./I18nProvider";

export function useChangeLocale() {
  const { user, accessToken, updateUser } = useAuth();
  const { locale, setLocale } = useLocalePreference();
  const router = useRouter();
  const [, startTransition] = useTransition();

  return async function changeLocale(next: Locale) {
    if (next === locale) return;

    await setLocale(next);

    if (user) {
      try {
        const csrf = await ensureCsrfToken();
        const updated = await authApi.updateMe(
          accessToken,
          { preferredLocale: next },
          csrf,
        );
        updateUser(updated);
      } catch {
        // Tampilkan toast "Preferensi bahasa gagal disimpan".
        // UI tetap memakai bahasa baru untuk sesi ini.
      }
    } else {
      localStorage.setItem(guestLocaleStorageKey, next);
    }

    startTransition(() => router.refresh());
  };
}
```

### 7.7 API contract

```http
PATCH /v1/auth/me
Authorization: Bearer <accessToken>
X-CSRF-Token: <token>
Content-Type: application/json

{ "preferredLocale": "en" }
```

Response `200`:

```json
{
  "id": "usr_...",
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "role": "ADMIN",
  "preferredLocale": "en",
  "...": "..."
}
```

Validasi: hanya `"id"` atau `"en"`; nilai lain → `400 Bad Request`.

---

## 8. Aturan Terjemahan

### 8.1 Prinsip

- Terjemahkan **teks platform**, bukan **data pengguna**.
- Jangan menerjemahkan: `LerniaLMS`, email, domain, path, nama sekolah/orang, judul & isi kursus/pengumuman, nilai enum yang dikirim ke API, nama key `localStorage`/`sessionStorage`, CSS class.
- Pisahkan **value** dan **label** pada select (contoh `ContactForm` subject, attendance status).
- Gunakan kalimat pendek dan konsisten; hindari campuran ID/EN dalam satu kalimat.
- Untuk istilah teknis yang lazim, pertahankan istilah Inggris dengan penjelasan jika perlu (mis. "dashboard" vs "dasbor" — pilih satu, rekomendasi "dasbor").

### 8.2 Nada bahasa

- Indonesia: formal tetapi ramah, "Anda" untuk pengguna, "kamu" hanya di copy marketing yang santai (pilih satu per area).
- Inggris: sentence case untuk label, title case untuk judul halaman.
- Hindari singkatan yang tidak umum (`Sis.`, `Guru B.`).

### 8.3 Plural

- Indonesia tidak berubah bentuk: `{count} siswa`, `{count} kursus`.
- Inggris memakai ICU plural.
- Jangan merakit plural manual dengan `+ "s"`.

Contoh:

```json
{
  "courses": {
    "count": "{count, plural, one {# kursus} other {# kursus}}"
  }
}
```

### 8.4 Tanggal, angka, mata uang

| Tipe | `id` | `en` |
| --- | --- | --- |
| Tanggal | `8 Des 2026` | `Dec 8, 2026` |
| Tanggal panjang | `8 Desember 2026` | `December 8, 2026` |
| Waktu | `14.30` | `2:30 PM` |
| Angka | `1.250` | `1,250` |
| Mata uang | `Rp1.250.000` | `Rp1,250,000` (rekomendasi tetap `Rp`) |
| Relative | `2 hari lagi` | `in 2 days` |

- Gunakan `useFormatter()`/`getFormatter()` dari next-intl, atau `Intl.*` dengan locale aktif.
- Pin `timeZone: "Asia/Jakarta"` di provider agar server/client sama.
- Jangan memakai `toLocaleDateString()` tanpa locale.
- Format nama file export tetap ASCII: `school-report-2026-12.pdf`.

### 8.5 Glosarium awal (ID)

| EN | ID |
| --- | --- |
| Dashboard | Dasbor |
| Overview | Ringkasan |
| Class | Kelas |
| Student | Siswa |
| Teacher | Guru |
| School admin | Admin sekolah |
| Superadmin | Superadmin |
| Course | Kursus |
| Curriculum | Kurikulum |
| Lesson / Material | Materi |
| Assignment | Tugas |
| Quiz | Kuis |
| Grading | Penilaian |
| Attendance | Kehadiran |
| Present / Late / Absent / Excused | Hadir / Terlambat / Tidak hadir / Izin |
| Grade | Nilai |
| Report card | Rapor |
| Announcement | Pengumuman |
| Schedule | Jadwal |
| Certificate | Sertifikat |
| Enrollment | Pendaftaran |
| Plan | Paket |
| Subscription | Langganan |
| Invoice | Tagihan |
| Payment | Pembayaran |
| Renewal | Perpanjangan |
| Billing cycle | Siklus tagihan |
| Quota | Kuota |
| Settings | Pengaturan |
| Profile | Profil |
| Sign in / Sign out | Masuk / Keluar |
| Register | Daftar |
| Search | Cari |
| Save / Cancel / Delete | Simpan / Batal / Hapus |
| Loading… | Memuat… |
| No data yet | Belum ada data |
| Custom pricing | Harga khusus |
| Feature | Fitur |
| Support | Dukungan |
| Privacy policy | Kebijakan privasi |
| Terms and conditions | Syarat dan ketentuan |

### 8.6 Pemetaan status

| Value | ID | EN |
| --- | --- | --- |
| `ACTIVE` | Aktif | Active |
| `INACTIVE` | Tidak aktif | Inactive |
| `DRAFT` | Draf | Draft |
| `PUBLISHED` | Terbit | Published |
| `ARCHIVED` | Arsip | Archived |
| `PENDING` | Menunggu | Pending |
| `PAID` | Lunas | Paid |
| `FAILED` | Gagal | Failed |
| `EXPIRED` | Kedaluwarsa | Expired |
| `OVERDUE` | Terlambat | Overdue |
| `PRESENT` | Hadir | Present |
| `LATE` | Terlambat | Late |
| `ABSENT` | Tidak hadir | Absent |
| `EXCUSED` | Izin | Excused |
| `SUSPENDED` | Ditangguhkan | Suspended |
| `INVITED` | Diundang | Invited |
| `SUPERADMIN` | Superadmin | Superadmin |
| `ADMIN` | Admin sekolah | School admin |
| `TEACHER` | Guru | Teacher |
| `STUDENT` | Siswa | Student |

---

## 9. Matriks QA

### 9.1 Persistensi

| # | Skenario | Ekspektasi |
| --- | --- | --- |
| 1 | Pengunjung baru tanpa cookie/localStorage | `id` |
| 2 | Guest ganti `en`, reload | `en` |
| 3 | Guest ganti `en`, tutup tab, buka lagi | `en` |
| 4 | Guest ganti `en`, login akun `id` | `id` |
| 5 | User `id` ganti `en`, logout, login | `en` |
| 6 | User `id` ganti `en`, cek localStorage | Tidak ada `lernia.locale` |
| 7 | User ganti `en`, buka perangkat lain | `en` setelah sesi dimuat |
| 8 | User di subdomain sekolah | Locale akun diterapkan |
| 9 | Dua tab guest, ganti di satu tab | Tab lain ikut (event `storage`) |
| 10 | API `PATCH /auth/me` gagal | UI tetap, toast error, akun tidak berubah |

### 9.2 Tampilan

| # | Area | Cek |
| --- | --- | --- |
| 11 | Landing | Hero, fitur, pricing, FAQ, footer, metadata |
| 12 | Auth | Semua form, error, status verifikasi |
| 13 | Admin | Semua menu sidebar, tabel, modal, export |
| 14 | Teacher | Workspace, absensi, penilaian |
| 15 | Student | Kuis (timer), submit tugas, sertifikat |
| 16 | Superadmin | Schools, plans, revenue, custom pricing |
| 17 | Shared | Toast, confirm, search, notifikasi, 404 |
| 18 | Export | PDF & Excel label/tanggal/angka |
| 19 | Email | Verifikasi, kredensial, reset, notifikasi |
| 20 | API error | Login gagal, email duplikat, akses ditolak |

### 9.3 Teknis

- [ ] Tidak ada hydration warning di console.
- [ ] `document.documentElement.lang` berubah saat switch.
- [ ] Tidak ada `toLocaleDateString()` tanpa locale tersisa.
- [ ] Tidak ada `rupiah()` duplikat.
- [ ] `next build` sukses.
- [ ] `pnpm typecheck` sukses.
- [ ] `pnpm -w lint` tidak menambah warning baru.
- [ ] Test API locale lulus.
- [ ] Ukuran bundle messages terukur dan terdokumentasi.
- [ ] Tidak ada HTML locale salah yang ter-cache.

---

## 10. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Flash bahasa saat login | User melihat `id` lalu `en` | Sinkronisasi sekali setelah sesi; cookie dari switch sebelumnya; pertimbangkan skeleton saat `ready === false` |
| Loop `router.refresh()` | Request berulang | Guard `useRef` per `user.id`; bandingkan locale sebelum apply |
| Cookie per-host di subdomain | Locale tidak ikut | Sinkronisasi dari akun setelah login |
| Dynamic rendering | Marketing tidak statis | Ukur; pisahkan marketing ke URL ber-locale jika perlu |
| Hydration mismatch tanggal | Error React | Pin `timeZone`, format lewat formatter |
| Messages membengkak | Bundle besar | Namespace per area; dynamic import; audit ukuran |
| UI setengah terjemahan | Kesan rusak | Feature flag switcher sampai Fase 4 selesai |
| Email/notifikasi tetap EN | Inkonsisten | Fase 11 sebelum rilis publik |
| Konten DB EN | Campur bahasa | Putuskan plan translation; konten guru dibiarkan |
| Legal pages mesin-terjemahan | Risiko hukum | Review manusia; EN tetap versi otoritatif |
| `localStorage` terisi untuk user login | Melanggar keputusan | Test khusus; guard `if (user)` |
| Locale akun menimpa pilihan guest saat login | Wajar, tapi bisa mengejutkan | Tampilkan toast "Bahasa mengikuti akun" (opsional) |
| Switch saat form terisi | Kehilangan draft | `router.refresh()` mempertahankan state client; uji dengan `useFormDraft` |

---

## 11. Definition of Done

### Per fase

- [ ] Semua item prioritas fase selesai.
- [ ] `pnpm typecheck` sukses.
- [ ] `pnpm --filter @lernialms/web build` sukses (untuk fase frontend).
- [ ] Tidak ada string EN baru yang bocor di area fase tersebut saat locale `id`.
- [ ] Screenshot/manual check area terkait (jika diminta).
- [ ] Tidak ada penurunan aksesibilitas (aria-label tetap ada dan diterjemahkan).
- [ ] Tidak ada regresi alur utama.

### Keseluruhan

- [ ] Default `id` untuk pengunjung dan akun baru.
- [ ] `en` tersedia dan dapat dipilih.
- [ ] Guest: preferensi bertahan di `localStorage`.
- [ ] User login: preferensi tersimpan di akun, bukan `localStorage`.
- [ ] Login di perangkat/host lain membawa preferensi akun.
- [ ] Semua UI platform, error umum, email, notifikasi, dan export utama sudah dua bahasa.
- [ ] Tidak ada hydration warning.
- [ ] Dokumentasi cara menambah bahasa ada.
- [ ] Rollback aman (flag switcher, field DB additive).

---

## 12. Keputusan yang Masih Terbuka

1. **Logout:** setelah logout, pulihkan preferensi guest dari `localStorage`, atau pertahankan locale terakhir?
   Rekomendasi: pulihkan jika ada; jika tidak, pertahankan dan simpan sebagai preferensi guest.
2. **Register:** bawa locale guest ke akun baru (`preferredLocale` di payload register)?
   Rekomendasi: ya, agar pilihan pengunjung tidak hilang.
3. **Plan `name`/`features`:** terjemahkan di DB (tabel/JSON) atau biarkan sebagai konten admin?
   Rekomendasi: mulai dengan seed `id` + `en` di tabel terjemahan; UI admin menyusul.
4. **Email kontak internal** (`[Contact] ...`): tetap `id` atau mengikuti locale pengirim?
   Rekomendasi: tetap `id`, karena dibaca tim internal.
5. **SEO marketing:** perlu URL dua bahasa sekarang, atau cukup cookie?
   Rekomendasi: cookie dulu; evaluasi setelah fase marketing selesai.
6. **Legal pages:** siapa yang menyetujui terjemahan `terms`/`privacy`?
   Rekomendasi: EN sebagai versi otoritatif, ID sebagai terjemahan resmi yang direview.
7. **Notifikasi:** simpan key+params (A) atau terjemahkan saat dibuat (B)?
   Rekomendasi: B untuk fase awal, evaluasi migrasi ke A jika volume besar.

---

## 13. Urutan Pengerjaan yang Disarankan

1. Fase 0 (fondasi) — 1–2 hari.
2. Fase 1 (DB + API) — 1 hari.
3. Fase 2 + 3 (provider, switcher, persistensi) — 2–3 hari.
4. Fase 4 (shared + auth) — 3–4 hari; aktifkan switcher setelah ini.
5. Fase 5 (marketing) — 4–6 hari.
6. Fase 6–9 (dashboard per role) — 10–15 hari.
7. Fase 10 (format/export) — 2–3 hari.
8. Fase 11 (API/email/notifikasi) — 4–6 hari.
9. Fase 12 (QA/rollout) — 2–3 hari.

Estimasi total: ±4–6 minggu untuk 1 developer, tergantung volume copy dan review legal. Fase 0–4 adalah milestone pertama yang bisa dilihat hasilnya (switcher + shell + auth).

---

## 14. Checklist Cepat Sebelum Mulai Coding

- [ ] Dokumen ini disetujui.
- [ ] Keputusan §12 dijawab (minimal nomor 1, 2, 3).
- [ ] Branch baru dibuat dari `main`.
- [ ] Backup DB staging.
- [ ] `pnpm install` bersih.
- [ ] `pnpm typecheck` hijau sebelum perubahan.
- [ ] Daftar 30 string prioritas untuk pilot (landing hero, login, dashboard shell, tombol utama) disiapkan sebagai bukti konsep.
- [ ] Ukuran `messages/*.json` dipantau sejak awal.
