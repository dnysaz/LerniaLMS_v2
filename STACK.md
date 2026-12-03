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
- Next.js (frontend) → NestJS (backend API) → PostgreSQL / Redis / R2
- Real-time: WebSockets (Socket.io via NestJS)
- Background jobs: BullMQ (Redis-based)

## Auth
- Google OAuth 2.0 (login with Google)
- Email/password login (JWT)
- JWT + refresh token

## Email
- Brevo (transactional emails: welcome, password reset, notifications)

## Key Features
- Course management (CRUD)
- Lesson/video streaming (HLS via FFmpeg)
- Enrollment & progress tracking
- Quiz & grading
- Certificates
- Admin dashboard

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
- FFmpeg on VPS for video transcoding to HLS
- Redis: caching, session, BullMQ queue