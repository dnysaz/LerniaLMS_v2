# LerniaLMS

Learning management system untuk school, madrasah, dan lembaga kursus.
Satu platform, empat peran: superadmin, admin school, teacher, dan student.

## Status

| Bagian | Status |
| --- | --- |
| Perencanaan produk | ✅ `FEATURE.md`, `PRICE.md`, `STACK.md` |
| Monorepo | ✅ Turborepo + pnpm workspaces |
| Frontend (landing page) | ✅ Next.js App Router |
| Frontend (dashboard) | 🚧 dasbor dummy + auth |
| Backend (NestJS) | 🚧 fondasi + auth + RBAC |
| Fitur akademik (kursus, kuis, absensi) | ⏳ belum dimulai |

## Struktur

```
.
├── apps/
│   ├── api/                 # NestJS + Prisma
│   │   ├── prisma/          # schema, migration, seed
│   │   └── src/
│   │       ├── common/      # guard, decorator, util
│   │       ├── config/      # validasi environment
│   │       └── modules/     # auth, users, schools, health
│   └── web/                 # Next.js frontend
│       └── src/
│           ├── app/         # App Router
│           ├── components/  # komponen landing & UI
│           └── data/        # konten landing
├── packages/
│   └── shared/              # tipe & konstanta bersama
├── docker-compose.yml       # PostgreSQL + Redis
├── FEATURE.md               # spesifikasi fitur
├── PRICE.md                 # model harga
├── STACK.md                 # stack & arsitektur
├── landingpage.html         # referensi desain awal (statis)
└── turbo.json
```

## Menjalankan

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm db:up          # PostgreSQL + Redis via Docker
pnpm db:migrate     # terapkan migration
pnpm db:seed        # akun demo
pnpm dev            # web + api + shared
```

- Web: <http://localhost:3000>
- API: <http://localhost:4000/v1>
- Swagger: <http://localhost:4000/docs>

Tanpa Docker, arahkan `DATABASE_URL` di `apps/api/.env` ke PostgreSQL yang
sudah berjalan, lalu jalankan `pnpm db:migrate` dan `pnpm db:seed`.

## Perintah

| Perintah | Keterangan |
| --- | --- |
| `pnpm dev` | Jalankan semua app dalam mode watch |
| `pnpm build` | Build semua app |
| `pnpm start` | Jalankan hasil build |
| `pnpm typecheck` | Cek tipe seluruh workspace |
| `pnpm db:up` / `db:down` | Nyalakan / matikan PostgreSQL + Redis |
| `pnpm db:migrate` | Terapkan migration Prisma |
| `pnpm db:seed` | Content akun dan school demo |
| `pnpm clean` | Bersihkan artefak build |

## Rute frontend

| Rute | Keterangan |
| --- | --- |
| `/` | Landing page publik |
| `/price` | Halaman harga |
| `/login` | Masuk (admin, teacher, student, superadmin) |
| `/register` | Daftarkan school + admin pertama |
| `/app` | Admin dashboard (data contoh) |
| `/sys-admin` | Superadmin dashboard (data contoh) |
| `/teacher` | Teacher dashboard (data contoh) |
| `/student` | Student dashboard (data contoh) |

Dashboard per peran sudah punya tampilan lengkap dengan data statis di
`apps/web/src/data/dashboard.ts`. Angka, nama, dan activity di dalamnya masih
contoh — belum tersambung ke API.

## API

| Method | Path | Akses |
| --- | --- | --- |
| GET | `/v1/health` | publik |
| POST | `/v1/auth/register` | publik |
| POST | `/v1/auth/login` | publik |
| POST | `/v1/auth/refresh` | cookie refresh |
| POST | `/v1/auth/logout` | cookie refresh |
| GET | `/v1/auth/me` | terautentikasi |
| GET | `/v1/auth/google` | publik (opsional) |
| GET | `/v1/users` | admin, superadmin |
| POST | `/v1/users` | admin, superadmin |
| PATCH | `/v1/users/:id` | admin, superadmin |
| GET | `/v1/schools/me` | terautentikasi |
| PATCH | `/v1/schools/me` | admin |
| GET | `/v1/schools` | superadmin |

Detail auth, akun demo, dan status fitur ada di `apps/api/README.md`.

## Langkah berikutnya

1. Model akademik: kursus, modul, pelajaran, enrollment, progres.
2. Quizzes/tugas: 5 tipe soal, attempt, timer server-side, auto-grading.
3. Attendance, pengumuman, notifikasi in-app + Brevo.
4. R2 (presigned upload), BullMQ, Socket.io, sertifikat PDF.
