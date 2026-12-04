# LerniaLMS

A learning management system for schools, madrasahs, and course providers.
One platform, four roles: superadmin, school admin, teacher, and student.

## Status

| Area | Status |
| --- | --- |
| Product planning | ✅ `FEATURE.md`, `PRICE.md`, `STACK.md` |
| Monorepo | ✅ Turborepo + pnpm workspaces |
| Frontend (landing page) | ✅ Next.js App Router |
| Frontend (dashboard) | 🚧 dummy dashboard + auth |
| Backend (NestJS) | 🚧 foundation + auth + RBAC |
| Academic features (courses, quizzes, attendance) | ⏳ not started |

## Structure

```
.
├── apps/
│   ├── api/                 # NestJS + Prisma
│   │   ├── prisma/          # schema, migrations, seed
│   │   └── src/
│   │       ├── common/      # guards, decorators, utilities
│   │       ├── config/      # environment validation
│   │       └── modules/     # auth, users, schools, health
│   └── web/                 # Next.js frontend
│       └── src/
│           ├── app/         # App Router
│           ├── components/  # landing and UI components
│           └── data/        # landing content
├── packages/
│   └── shared/              # shared types and constants
├── docker-compose.yml       # PostgreSQL + Redis
├── FEATURE.md               # feature specification
├── PRICE.md                 # pricing model
├── STACK.md                 # stack and architecture
├── landingpage.html         # initial static design reference
└── turbo.json
```

## Getting Started

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm db:up          # PostgreSQL + Redis via Docker
pnpm db:migrate     # apply migrations
pnpm db:seed        # demo accounts
pnpm dev            # web + api + shared
```

- Web: <http://localhost:3000>
- API: <http://localhost:4000/v1>
- Swagger: <http://localhost:4000/docs>

Without Docker, point `DATABASE_URL` in `apps/api/.env` at a PostgreSQL
instance that is already running, then run `pnpm db:migrate` and
`pnpm db:seed`.

## Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run all apps in watch mode |
| `pnpm build` | Build all apps |
| `pnpm start` | Run the built output |
| `pnpm typecheck` | Type-check the whole workspace |
| `pnpm db:up` / `db:down` | Start / stop PostgreSQL + Redis |
| `pnpm db:migrate` | Apply Prisma migrations |
| `pnpm db:seed` | Seed demo accounts and school |
| `pnpm clean` | Remove build artifacts |

## Frontend Routes

| Route | Description |
| --- | --- |
| `/` | Public landing page |
| `/price` | Pricing page |
| `/login` | Sign in (admin, teacher, student, superadmin) |
| `/register` | Register a school + first admin |
| `/app` | Admin dashboard (sample data) |
| `/sys-admin` | Superadmin dashboard (sample data) |
| `/teacher` | Teacher dashboard (sample data) |
| `/student` | Student dashboard (sample data) |

Role dashboards already have complete layouts backed by static data in
`apps/web/src/data/dashboard.ts`. The numbers, names, and activity inside them
are still examples — they are not yet wired to the API.

## API

| Method | Path | Access |
| --- | --- | --- |
| GET | `/v1/health` | public |
| POST | `/v1/auth/register` | public |
| POST | `/v1/auth/login` | public |
| POST | `/v1/auth/refresh` | refresh cookie |
| POST | `/v1/auth/logout` | refresh cookie |
| GET | `/v1/auth/me` | authenticated |
| GET | `/v1/auth/google` | public (optional) |
| GET | `/v1/users` | admin, superadmin |
| POST | `/v1/users` | admin, superadmin |
| PATCH | `/v1/users/:id` | admin, superadmin |
| GET | `/v1/schools/me` | authenticated |
| PATCH | `/v1/schools/me` | admin |
| GET | `/v1/schools` | superadmin |
| POST | `/v1/contact` | public |

Auth details, demo accounts, and feature status are documented in
`apps/api/README.md`.

## Next Steps

1. Academic model: courses, modules, lessons, enrollment, progress.
2. Quizzes/assignments: 5 question types, attempts, server-side timer, auto-grading.
3. Attendance, announcements, in-app + Brevo notifications.
4. R2 (presigned upload), BullMQ, Socket.io, PDF certificates.
