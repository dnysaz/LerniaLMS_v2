# Page help articles

One floating (i) button sits at the bottom right of every dashboard
page. Clicking it opens the article for that page. The article text
lives in a `.md` file here:

    src/help-docs/{locale}/{area}/{page}.md

- `locale` is `id` or `en`. A missing locale falls back to English.
- The button never appears on pages outside the dashboard areas
  (public pages, login, register, and so on).
- The article is read from disk on each request by the route
  `/api/help/[area]/[...page]`, which needs a valid signed-in
  session (the same HS256 access token the API issues, checked
  with `JWT_SECRET`). The web server therefore needs `JWT_SECRET`
  in its environment. These files are never put in `public/` and
  never served as static files.
- Editing a `.md` file needs no rebuild. Adding a new article needs
  one map entry in `src/lib/helpDocs.ts` and a web rebuild.

## Rules

- The article is rendered by `MarkdownText`. In-app links (paths
  that start with `/`) are routed inside the app and close the
  modal; other links open in a new tab.
- The slug comes only from the pathname, never from a translated
  page title. Detail pages reuse the parent article:
  `/app/students/[id]` uses `students`, `/app/curriculum/[id]/edit`
  uses `curriculum`.
- If the pathname is not in the map, no button is shown.
- If the route is mapped but the `.md` file does not exist yet, the
  modal shows the "not written yet" message:
  "A guide for this page does not exist yet. Please contact your
  school admin for help." (id: "Panduan untuk halaman ini belum
  ada. Silakan hubungi admin sekolah Anda untuk bantuan.")
- Write each article for its own page, in both languages. Do not
  copy one shared text block into every file.

## What an article contains

Every article answers the question "how do I do my job on this
page", not only "what is this page". Use these sections in order:

1. `## What this page is for` / `## Untuk apa halaman ini`: one
   short paragraph.
2. `## Before you start` / `## Sebelum mulai`: what must exist
   first, with a link to the page that creates it (for example a
   class before a student, a plan before a class).
3. `## How to use it` / `## Langkah memakai`: numbered steps.
4. `## Things to keep in mind` / `## Hal yang perlu diperhatikan`.
5. `## When something is wrong` / `## Kalau ada masalah`.
6. `## Related pages` / `## Halaman terkait`: 3 to 5 links.

## Links inside an article

- Write a link to another page in the app as a path:
  `[Classes](/app/classes)`. The article modal closes and the app
  opens that page, so the reader can continue there.
- Every path must be a real page of the app and must be a route
  that has a help article (see the index below). Do not invent a
  path.
- Link to the page that solves the problem, not to a general page:
  "create a class first: [Classes](/app/classes)", "set the ID
  pattern: [School profile](/app/profile)", "quota: [Plan](/app/plans)".
- Do not link a page to itself, unless the article covers two
  routes (for example `/app/courses` uses the curriculum article).
- External links must start with `https://` and open in a new tab.
- Keep links inside the reader's own area when the page is
  role-limited (a teacher cannot open `/app/...`).

## Index

### Area: app (school admin)

| Route | File |
| --- | --- |
| /app | app/overview.md |
| /app/classes | app/classes.md |
| /app/students | app/students.md |
| /app/teachers | app/teachers.md |
| /app/curriculum | app/curriculum.md |
| /app/courses | app/curriculum.md |
| /app/quizzes | app/quizzes.md |
| /app/attendance | app/attendance.md |
| /app/announcements | app/announcements.md |
| /app/analytics | app/analytics.md |
| /app/plans | app/plans.md |
| /app/custom-pricing | app/plans.md |
| /app/payments | app/payments.md |
| /app/profile | app/profile.md |
| /app/school-site | app/school-site.md |
| /app/settings | app/settings.md |
| /app/activity-log | app/activity-log.md |
| /app/users | app/students.md |

### Area: teacher

| Route | File |
| --- | --- |
| /teacher | teacher/overview.md |
| /teacher/courses | teacher/courses.md |
| /teacher/quizzes | teacher/quizzes.md |
| /teacher/reports | teacher/reports.md |
| /teacher/grading | teacher/grading.md |
| /teacher/classes | teacher/classes.md |
| /teacher/schedule | teacher/schedule.md |
| /teacher/attendance | teacher/attendance.md |
| /teacher/announcements | teacher/announcements.md |
| /teacher/students | teacher/students.md |
| /teacher/analytics | teacher/analytics.md |

### Area: student

| Route | File |
| --- | --- |
| /student | student/overview.md |
| /student/class | student/classes.md |
| /student/classes | student/classes.md |
| /student/courses | student/courses.md |
| /student/assignments | student/assignments.md |
| /student/quizzes | student/quizzes.md |
| /student/schedule | student/schedule.md |
| /student/grades | student/grades.md |
| /student/certificates | student/certificates.md |
| /student/announcements | student/announcements.md |
| /student/profile | student/profile.md |

### Area: sys-admin

| Route | File |
| --- | --- |
| /sys-admin | sys-admin/overview.md |
| /sys-admin/schools | sys-admin/schools.md |
| /sys-admin/users | sys-admin/users.md |
| /sys-admin/plans | sys-admin/plans.md |
| /sys-admin/custom-pricing | sys-admin/custom-pricing.md |
| /sys-admin/revenue | sys-admin/revenue.md |
| /sys-admin/activity | sys-admin/activity.md |
| /sys-admin/health | sys-admin/health.md |
| /sys-admin/settings | sys-admin/settings.md |

### Area: notifications

| Route | File |
| --- | --- |
| /notifications | notifications/notifications.md |
