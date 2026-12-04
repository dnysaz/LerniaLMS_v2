# @lernialms/api

LerniaLMS backend: NestJS 12, Prisma, PostgreSQL, JWT + refresh tokens, RBAC.

## Getting Started

```bash
# from the repo root
docker compose up -d postgres redis   # or: pnpm db:up

cp apps/api/.env.example apps/api/.env
pnpm install
pnpm --filter @lernialms/api prisma:deploy
pnpm --filter @lernialms/api db:seed
pnpm --filter @lernialms/api dev
```

- API: <http://localhost:4000/v1>
- Swagger: <http://localhost:4000/docs>
- Health: <http://localhost:4000/v1/health>

## Demo Accounts (seed output)

| Role | Email | Password |
| --- | --- | --- |
| Superadmin | `sysadmin@lernialms.com` | `Lemarikaca01#` |
| Admin | `admin@lernialms.com` | `Lemarikaca01#` |
| Teacher | `teacher@lernialms.com` | `Lemarikaca01#` |
| Student | `student@lernialms.com` | `Lemarikaca01#` |

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| GET | `/v1/health` | public |
| POST | `/v1/auth/register` | public (creates school + admin) |
| POST | `/v1/auth/login` | public |
| POST | `/v1/auth/refresh` | refresh cookie |
| POST | `/v1/auth/logout` | refresh cookie |
| GET | `/v1/auth/me` | all roles |
| GET | `/v1/auth/google` | public (when configured) |
| GET | `/v1/auth/google/callback` | public (when configured) |
| GET | `/v1/users` | admin, superadmin |
| POST | `/v1/users` | admin, superadmin |
| PATCH | `/v1/users/:id` | admin, superadmin |
| GET | `/v1/schools/me` | all roles |
| PATCH | `/v1/schools/me` | admin |
| GET | `/v1/schools` | superadmin |
| POST | `/v1/contact` | public |

## Auth Flow

1. `POST /auth/login` returns an `accessToken` (15-minute JWT) and sets
   `lernia_refresh` as an httpOnly cookie (`path=/v1/auth`).
2. The frontend keeps the access token in memory and sends it as
   `Authorization: Bearer <token>`.
3. When the access token expires, call `POST /auth/refresh` with
   `credentials: "include"`. The refresh token is rotated on every use.
4. Logout revokes the refresh token and clears the cookie.
5. After login, redirect the user based on role:
   `ADMIN → /app`, `TEACHER → /teacher`, `STUDENT → /student`,
   `SUPERADMIN → /sys-admin`.

Refresh tokens are stored as SHA-256 hashes in the `refresh_tokens` table, so
they are never persisted in their original form.

## Feature Status

Implemented:

- NestJS foundation, environment validation (zod), Swagger, CORS, rate limiting.
- Prisma schema: `School`, `User`, `RefreshToken`.
- School + admin registration, email/password login, refresh rotation, logout.
- Google OAuth (active when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are set).
- Global RBAC + role guards.
- Basic user CRUD (create teacher/student with an initial password, list, suspend).
- School settings + school listing for superadmin.
- Public contact form endpoint that delivers messages by email (Brevo).

Not yet implemented (next stage):

- Course, lesson, quiz, assignment, attendance, announcement, and certificate models.
- Brevo (initial password emails), R2, BullMQ, Socket.io, Redis cache.
- Bulk student creation via CSV.
