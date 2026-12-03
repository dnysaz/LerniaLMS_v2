# ADR 0001 — Routing per peran dan isolasi data antar sekolah

- **Status:** Accepted
- **Tanggal:** 2026-12-03
- **Konteks:** Evaluasi arsitektur LerniaLMS

## Keputusan

1. **Tidak memakai subdomain per sekolah.** Satu domain melayani semua sekolah.
   Routing ditentukan oleh peran pengguna:
   - `/app` — admin sekolah
   - `/teacher` — guru
   - `/student` — siswa
   - `/sys-admin` — superadmin platform
2. **Isolasi data memakai `schoolId`** yang tersimpan di setiap tabel milik
   sekolah, bukan database/schema terpisah per tenant.
3. **Autentikasi stateless**: access token JWT di memori + refresh token
   HttpOnly cookie. Tidak ada session server.
4. **Satu origin saat deploy**: reverse proxy melayani web di `/` dan API di
   `/v1`, sehingga cookie tidak melintasi origin.

## Konsekuensi

- Setiap query baru **wajib** memfilter `schoolId` (kecuali `SUPERADMIN`).
  Karena tidak ada RLS, kesalahan filter adalah risiko kebocoran data. Regression
  test lintas sekolah wajib ada (lihat `BUGFIX-TODO.md` 5.1).
- `School.slug` tetap disimpan untuk keperluan branding/identitas, tetapi tidak
  dipakai untuk resolusi tenant dari `Host` header.
- `User.email` unik global; satu orang belum bisa menjadi anggota dua sekolah.
  Jika kebutuhan itu muncul, ubah menjadi `@@unique([schoolId, email])` dan
  tinjau ulang alur login.
- `app.set("trust proxy", 1)` hanya benar jika API selalu di belakang satu
  reverse proxy. Jika API diekspos langsung, hapus baris tersebut agar
  `X-Forwarded-For` tidak bisa dipalsukan.
