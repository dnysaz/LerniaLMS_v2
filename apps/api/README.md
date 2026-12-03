# @lernialms/api

Backend LerniaLMS: NestJS 12, Prisma, PostgreSQL, JWT + refresh token, RBAC.

## Menjalankan

```bash
# dari root repo
docker compose up -d postgres redis   # atau: pnpm db:up

cp apps/api/.env.example apps/api/.env
pnpm install
pnpm --filter @lernialms/api prisma:deploy
pnpm --filter @lernialms/api db:seed
pnpm --filter @lernialms/api dev
```

- API: <http://localhost:4000/v1>
- Swagger: <http://localhost:4000/docs>
- Health: <http://localhost:4000/v1/health>

## Akun demo (hasil seed)

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Superadmin | `sysadmin@lernialms.com` | `Lemarikaca01#` |
| Admin | `admin@lernialms.com` | `Lemarikaca01#` |
| Teacher | `teacher@lernialms.com` | `Lemarikaca01#` |
| Student | `student@lernialms.com` | `Lemarikaca01#` |

## Endpoint

| Method | Path | Akses |
| --- | --- | --- |
| GET | `/v1/health` | publik |
| POST | `/v1/auth/register` | publik (buat school + admin) |
| POST | `/v1/auth/login` | publik |
| POST | `/v1/auth/refresh` | cookie refresh |
| POST | `/v1/auth/logout` | cookie refresh |
| GET | `/v1/auth/me` | all roles |
| GET | `/v1/auth/google` | publik (jika dikonfigurasi) |
| GET | `/v1/auth/google/callback` | publik (jika dikonfigurasi) |
| GET | `/v1/users` | admin, superadmin |
| POST | `/v1/users` | admin, superadmin |
| PATCH | `/v1/users/:id` | admin, superadmin |
| GET | `/v1/schools/me` | all roles |
| PATCH | `/v1/schools/me` | admin |
| GET | `/v1/schools` | superadmin |

## Alur auth

1. `POST /auth/login` mengembalikan `accessToken` (JWT 15 menit) dan menetapkan
   `lernia_refresh` sebagai cookie httpOnly (`path=/v1/auth`).
2. Frontend menyimpan access token di memori dan mengirimnya sebagai
   `Authorization: Bearer <token>`.
3. Saat access token kedaluwarsa, panggil `POST /auth/refresh` dengan
   `credentials: "include"`. Token refresh dirotasi setiap kali dipakai.
4. Logout mencabut refresh token dan menghapus cookie.
5. Setelah login, arahkan pengguna based on peran:
   `ADMIN → /app`, `TEACHER → /teacher`, `STUDENT → /student`,
   `SUPERADMIN → /sys-admin`.

Refresh token disimpan sebagai hash SHA-256 di tabel `refresh_tokens`, sehingga
tidak pernah tersimpan dalam bentuk asli.

## Status fitur

Sudah ada:

- Fondasi NestJS, validasi env (zod), Swagger, CORS, rate limiting.
- Prisma schema: `School`, `User`, `RefreshToken`.
- Register school + admin, login email/password, refresh rotation, logout.
- Google OAuth (active jika `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` diisi).
- RBAC global + guard peran.
- CRUD pengguna dasar (buat teacher/student dengan kata sandi awal, list, suspend).
- Settings school + daftar school untuk superadmin.

Not yet ada (tahap berikutnya):

- Model kursus, pelajaran, kuis, tugas, absensi, pengumuman, sertifikat.
- Brevo (email kata sandi awal), R2, BullMQ, Socket.io, Redis cache.
- Bulk create student via CSV.
