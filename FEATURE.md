# LerniaLMS - Features

## Product Positioning
- LerniaLMS is a **general-purpose LMS**, not limited to any single school level.
- It can be used by **schools, universities/colleges, training institutes, course providers, and similar education organizations**.
- Avoid school-level-specific wording (SD/SMP/SMK/madrasah) in UI and docs; use generic terms like "institution", "organization", "class/group", "learner".
- All UI and API text must be in **English**.

## Auth & User
- Google OAuth 2.0 login
- Email/password login (JWT + refresh token)
- User roles:
  - **Superadmin** - LMS developer/platform owner
  - **Admin** - School/institution that orders LMS
  - **Teacher** - Created by admin, teaches courses
  - **Student** - Created by admin, uses LMS
- Profile management

## URL Routing & Redirect
- `lernialms.com` - Homepage (public)
- `lernialms.com/price` - Pricing page (public)
- `lernialms.com/app` - Admin dashboard
- `lernialms.com/teacher` - Teacher dashboard
- `lernialms.com/student` - Student dashboard
- `lernialms.com/sys-admin` - Superadmin dashboard
- After login, system checks role automatically and redirects to appropriate dashboard
- Role-based access control (RBAC): each role only sees its own dashboard
- Email confirmation link sent on school registration (Brevo)
- Password reset by email: request a link, then choose a new password

## User Account Management (Admin)
- Create teacher/student accounts manually (1-by-1)
- Bulk create student accounts (CSV upload or API)
- Auto-generate initial password for new accounts
- Email notification sent to new users (via Brevo)
- "Reset password" emails a single-use reset link; admins never see passwords
- Students can change password after first login

## Course Management (Instructor)
- Create, edit, delete courses
- Course categories & tags
- Lesson management (add, reorder, edit)
- Module/section organization
- Course publish/draft status

## Content Creation
- Rich text editor for lessons
- Video via YouTube link (teachers/admins upload to YouTube, then paste link in LMS)
- Teacher can upload PDF quizzes/assignments for students to open/download
- File upload (PDF, documents) to R2
- File size limits:
  - Max 2MB per file (all file types) for direct upload to R2
  - For files larger than 2MB, use Google Drive link instead
  - Supported file types: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, JPG, PNG
- Quiz & Assignment types:
  - **Multiple Choice** - Multiple choice, auto-graded
  - **Short Answer** - Direct answer, manual grading by teacher
  - **Video Assignment** - Student uploads video to YouTube, pastes link in LMS
  - **Link Assignment** - Student submits any link (video, document, website, etc.)
  - **File Upload** - Student uploads PDF/Word/Excel answers to R2
- Question bank management
- Manual grading for short answer & assignments

## Student Experience
- Course catalog & search
- Enroll in courses
- Lesson navigation (next/prev)
- Video progress tracking
- Quiz taking & auto-grading
- Course completion & certificates
- Learning history

## Progress Tracking
- Per-lesson progress
- Overall course progress
- Time spent tracking
- Completion certificates (PDF)

## Real-time Features
- WebSocket/live updates — **not implemented yet** (still REST)
- Live quiz timer — the timer runs on the client
- Chat/announcement — announcements via REST, not real-time yet

## Notifications
- Email via Brevo (welcome, password reset, course updates)
- In-app notifications

## Admin Dashboard
- User management
- Course moderation
- Analytics & reports
- Platform settings

## Information / Announcements
- Broadcast system for teachers/admins to create announcements
- Students can read announcements (e.g., holiday info, school updates)
- Rich text editor for announcements
- Pin important announcements
- Schedule announcements (publish date/time)

## Attendance System
- Teachers can mark student attendance per course/session
- Admin can check attendance records for teachers and students
- Attendance reports & analytics
- Export attendance to PDF/Excel
- Bulk attendance marking

## Integrations
- Cloudflare R2 (file storage)
- Google OAuth
- Brevo (email)
- Redis (cache, BullMQ)

## Future Enhancements
- Discussion forums
- Assignment submission
- Live streaming classes
- Mobile app
- SCORM support