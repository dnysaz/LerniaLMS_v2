import type { IconName } from "@/components/ui/Icon";

export type NavItem = {
  icon: IconName;
  /** Key under `landing.nav.items`. */
  key: string;
  href: string;
  /** Literal description (for example a URL) shown instead of a translated one. */
  description?: string;
};

export type NavGroup = {
  /** Key under `landing.nav.groups`. */
  key: string;
  href: string;
  columns: 2 | 3 | 4;
  items: NavItem[];
};

export type Role = {
  icon: IconName;
  /** Key under `landing.roles.list`. */
  key: string;
  path: string;
  href: string;
  perks: string[];
};

export type Plan = {
  name: string;
  price: string;
  period: string;
  perks: string[];
  featured?: boolean;
  cta: string;
};

export type Lesson = {
  icon: IconName;
  title: string;
  meta: string;
};

export const navGroups: NavGroup[] = [
  {
    key: "features",
    href: "/#features",
    columns: 3,
    items: [
      { icon: "book", key: "courses", href: "/#features" },
      { icon: "quiz", key: "quizzes", href: "/#features" },
      { icon: "ok", key: "attendance", href: "/#features" },
      { icon: "mega", key: "announcements", href: "/#features" },
      { icon: "award", key: "progress", href: "/#features" },
      { icon: "upload", key: "bulkAccounts", href: "/#features" },
    ],
  },
  {
    key: "roles",
    href: "/#roles",
    columns: 3,
    items: [
      { icon: "school", key: "schoolAdmin", href: "/app", description: "lernialms.com/app" },
      { icon: "cap", key: "teachers", href: "/teacher", description: "lernialms.com/teacher" },
      { icon: "user", key: "students", href: "/student", description: "lernialms.com/student" },
    ],
  },
  {
    key: "pricing",
    href: "/price",
    columns: 2,
    items: [
      { icon: "chart", key: "viewPlans", href: "/price" },
      { icon: "chart", key: "customPricing", href: "/custom-pricing" },
    ],
  },
  {
    key: "help",
    href: "/#faq",
    columns: 3,
    items: [
      { icon: "file", key: "faq", href: "/#faq" },
      { icon: "chart", key: "customPricing", href: "/custom-pricing" },
      { icon: "arrow", key: "startFree", href: "/price" },
      { icon: "school", key: "adminLogin", href: "/app" },
      { icon: "cap", key: "teacherLogin", href: "/teacher" },
      { icon: "user", key: "studentLogin", href: "/student" },
    ],
  },
];

export const roles: Role[] = [
  {
    icon: "school",
    key: "schoolAdmin",
    path: "lernialms.com/app",
    href: "/app",
    perks: ["0", "1", "2"],
  },
  {
    icon: "cap",
    key: "teachers",
    path: "your-school.lernialms.com/teacher",
    href: "/teacher",
    perks: ["0", "1", "2"],
  },
  {
    icon: "user",
    key: "students",
    path: "your-school.lernialms.com/student",
    href: "/student",
    perks: ["0", "1", "2"],
  },
];

/** Keys under `landing.faq.items`. */
export const faqs = ["q1", "q2", "q3", "q4", "q5"] as const;

export const heroLessons: Lesson[] = [
  { icon: "play", title: "Introduction to Functions", meta: "Video · 12 minutes" },
  { icon: "file", title: "Chapter 1 Exercises", meta: "PDF · 1.2 MB" },
  { icon: "quiz", title: "Chapter 1 Quiz", meta: "Multiple choice · 20 questions" },
  { icon: "play", title: "Quadratic Functions", meta: "Video · 18 minutes" },
];

export const attendanceInitials = [
  "AD",
  "BR",
  "CN",
  "DK",
  "EP",
  "FH",
  "GA",
  "HS",
  "IM",
  "JT",
];

export const railIcons: IconName[] = ["home", "book", "users", "ok", "chart"];
