/**
 * Route -> help article map for the floating (i) button.
 *
 * Keys are URL prefixes. The longest matching prefix wins, so detail
 * pages reuse their parent article:
 *   /app/students/abc123 -> { area: "app", page: "students" }
 *   /app/curriculum/9/edit -> { area: "app", page: "curriculum" }
 * The article file is src/help-docs/{locale}/{area}/{page}.md.
 * See src/help-docs/helpDocs.md for the full per-area index.
 *
 * Slugs come from the pathname only, never from translated titles.
 * Routes that are not in this map show no help button at all.
 */

export type HelpDocRef = {
  area: string;
  page: string;
};

const ROUTES: Record<string, HelpDocRef> = {
  // School admin (/app)
  "/app": { area: "app", page: "overview" },
  "/app/classes": { area: "app", page: "classes" },
  "/app/students": { area: "app", page: "students" },
  "/app/teachers": { area: "app", page: "teachers" },
  "/app/curriculum": { area: "app", page: "curriculum" },
  "/app/courses": { area: "app", page: "curriculum" },
  "/app/quizzes": { area: "app", page: "quizzes" },
  "/app/attendance": { area: "app", page: "attendance" },
  "/app/announcements": { area: "app", page: "announcements" },
  "/app/analytics": { area: "app", page: "analytics" },
  "/app/plans": { area: "app", page: "plans" },
  "/app/custom-pricing": { area: "app", page: "plans" },
  "/app/payments": { area: "app", page: "payments" },
  "/app/profile": { area: "app", page: "profile" },
  "/app/school-site": { area: "app", page: "school-site" },
  "/app/settings": { area: "app", page: "settings" },
  "/app/activity-log": { area: "app", page: "activity-log" },
  "/app/users": { area: "app", page: "students" },

  // Teacher (/teacher)
  "/teacher": { area: "teacher", page: "overview" },
  "/teacher/courses": { area: "teacher", page: "courses" },
  "/teacher/quizzes": { area: "teacher", page: "quizzes" },
  "/teacher/reports": { area: "teacher", page: "reports" },
  "/teacher/grading": { area: "teacher", page: "grading" },
  "/teacher/classes": { area: "teacher", page: "classes" },
  "/teacher/schedule": { area: "teacher", page: "schedule" },
  "/teacher/attendance": { area: "teacher", page: "attendance" },
  "/teacher/announcements": { area: "teacher", page: "announcements" },
  "/teacher/students": { area: "teacher", page: "students" },
  "/teacher/analytics": { area: "teacher", page: "analytics" },
  "/teacher/profile": { area: "teacher", page: "profile" },

  // Student (/student)
  "/student": { area: "student", page: "overview" },
  "/student/class": { area: "student", page: "classes" },
  "/student/classes": { area: "student", page: "classes" },
  "/student/courses": { area: "student", page: "courses" },
  "/student/assignments": { area: "student", page: "assignments" },
  "/student/quizzes": { area: "student", page: "quizzes" },
  "/student/schedule": { area: "student", page: "schedule" },
  "/student/grades": { area: "student", page: "grades" },
  "/student/certificates": { area: "student", page: "certificates" },
  "/student/announcements": { area: "student", page: "announcements" },
  "/student/profile": { area: "student", page: "profile" },

  // Superadmin (/sys-admin)
  "/sys-admin": { area: "sys-admin", page: "overview" },
  "/sys-admin/schools": { area: "sys-admin", page: "schools" },
  "/sys-admin/users": { area: "sys-admin", page: "users" },
  "/sys-admin/plans": { area: "sys-admin", page: "plans" },
  "/sys-admin/custom-pricing": { area: "sys-admin", page: "custom-pricing" },
  "/sys-admin/revenue": { area: "sys-admin", page: "revenue" },
  "/sys-admin/activity": { area: "sys-admin", page: "activity" },
  "/sys-admin/health": { area: "sys-admin", page: "health" },
  "/sys-admin/settings": { area: "sys-admin", page: "settings" },

  // Outside the dashboard shell (explicit slug).
  "/notifications": { area: "notifications", page: "notifications" },
};

const PREFIXES = Object.keys(ROUTES).sort((a, b) => b.length - a.length);

export function resolveHelpDoc(slug: string): HelpDocRef | null {
  if (!slug) return null;
  const clean = slug.split("?")[0]!.split("#")[0]!.replace(/\/+$/, "") || "/";
  if (clean === "/app" || clean === "/teacher" || clean === "/student" || clean === "/sys-admin") {
    return ROUTES[clean] ?? null;
  }
  for (const prefix of PREFIXES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) {
      return ROUTES[prefix] ?? null;
    }
  }
  return null;
}
