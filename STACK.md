# LerniaLMS - Stack & Architecture

## Stack
- **FE**: Next.js (React)
- **BE**: NestJS
- **DB**: PostgreSQL
- **Storage**: Cloudflare R2
- **Cache/Queue**: Redis
- **Deployment**: VPS (Docker)

## Styling
- Tailwind CSS (latest)
- Modern minimalist design
- Reference: https://minimals.cc/
- Design tokens: clean typography, soft shadows, rounded corners

## Architecture
- Next.js (frontend) → NestJS (backend API) → PostgreSQL / R2
- Real-time: **belum diimplementasikan** (rencana Socket.io)
- Background jobs: **belum diimplementasikan** (rencana BullMQ/Redis)

## Auth
- Google OAuth 2.0 (login with Google)
- Email/password login (JWT)
- JWT + refresh token

## Email
- Brevo (transactional emails: welcome, password reset, notifications)

## Key Features
- Course management (CRUD)
- Lesson/video content via YouTube/Drive/Canva links (no transcoding)
- Quiz & grading
- Admin dashboard
- Enrollment & progress tracking — **rencana** (model belum ada)
- Certificates — **rencana** (UI masih dummy)

## Deployment
- VPS with Docker
- Docker Compose for all services

## Project Structure (Mono-repo)
- Turborepo for build orchestration
- pnpm workspaces
- `apps/web` - Next.js frontend
- `apps/api` - NestJS backend
- `packages/shared` - shared types & utilities

## Storage
- Cloudflare R2 for non-video files (PDFs, documents, images)
- YouTube for video content (teachers/admins upload to YouTube, then paste link in LMS)

## Notes
- R2 = S3-compatible storage (replaces AWS S3)
- Video content uses YouTube/Drive/Canva embeds; no FFmpeg/HLS pipeline.
- Redis is not used by the API yet (no cache/queue/session dependency).