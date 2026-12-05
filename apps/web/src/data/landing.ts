import type { IconName } from "@/components/ui/Icon";

export type NavItem = {
  icon: IconName;
  title: string;
  description: string;
  href: string;
};

export type NavGroup = {
  label: string;
  href: string;
  columns: 2 | 3 | 4;
  items: NavItem[];
};

export type Role = {
  icon: IconName;
  name: string;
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

export type Faq = {
  question: string;
  answer: string;
};

export type Lesson = {
  icon: IconName;
  title: string;
  meta: string;
};

export const navGroups: NavGroup[] = [
  {
    label: "Features",
    href: "/#features",
    columns: 3,
    items: [
      {
        icon: "book",
        title: "Courses and materials",
        description: "Modules, lessons, videos, documents",
        href: "/#features",
      },
      {
        icon: "quiz",
        title: "Quizzes and assignments",
        description: "Five question types, auto grading",
        href: "/#features",
      },
      {
        icon: "ok",
        title: "Attendance",
        description: "Record and export to PDF or Excel",
        href: "/#features",
      },
      {
        icon: "mega",
        title: "Announcements",
        description: "Pin and schedule info",
        href: "/#features",
      },
      {
        icon: "award",
        title: "Progress and certificates",
        description: "Track learning, print certificates",
        href: "/#features",
      },
      {
        icon: "upload",
        title: "Bulk accounts",
        description: "Create student accounts via CSV",
        href: "/#features",
      },
    ],
  },
  {
    label: "Roles",
    href: "/#roles",
    columns: 3,
    items: [
      {
        icon: "school",
        title: "School admin",
        description: "lernialms.com/app",
        href: "/app",
      },
      {
        icon: "cap",
        title: "Teachers",
        description: "lernialms.com/teacher",
        href: "/teacher",
      },
      {
        icon: "user",
        title: "Students",
        description: "lernialms.com/student",
        href: "/student",
      },
    ],
  },
  {
    label: "Pricing",
    href: "/price",
    columns: 2,
    items: [
      {
        icon: "chart",
        title: "View plans",
        description: "See all available plans",
        href: "/price",
      },
      {
        icon: "chart",
        title: "Custom pricing",
        description: "Request a plan that fits your institution",
        href: "/custom-pricing",
      },
    ],
  },
  {
    label: "Help",
    href: "/#faq",
    columns: 3,
    items: [
      {
        icon: "file",
        title: "FAQ",
        description: "Quick answers about LerniaLMS",
        href: "/#faq",
      },
      {
        icon: "chart",
        title: "Custom pricing",
        description: "Request a plan that fits your institution",
        href: "/custom-pricing",
      },
      {
        icon: "arrow",
        title: "Start free",
        description: "Register your school",
        href: "/price",
      },
      {
        icon: "school",
        title: "Admin login",
        description: "School dashboard",
        href: "/app",
      },
      {
        icon: "cap",
        title: "Teacher login",
        description: "Teacher dashboard",
        href: "/teacher",
      },
      {
        icon: "user",
        title: "Student login",
        description: "Student dashboard",
        href: "/student",
      },
    ],
  },
];

export const roles: Role[] = [
  {
    icon: "school",
    name: "School admin",
    path: "your-school.lernialms.com/app",
    href: "/app",
    perks: [
      "Create teacher and student accounts",
      "View attendance recap and analytics",
      "Manage plans and settings",
    ],
  },
  {
    icon: "cap",
    name: "Teachers",
    path: "your-school.lernialms.com/teacher",
    href: "/teacher",
    perks: [
      "Create courses, quizzes, and assignments",
      "Grade answers and record attendance",
      "Send announcements",
    ],
  },
  {
    icon: "user",
    name: "Students",
    path: "your-school.lernialms.com/student",
    href: "/student",
    perks: [
      "Enroll and follow courses",
      "Take quizzes with timer",
      "Get PDF certificates",
    ],
  },
];

export const faqs: Faq[] = [
  {
    question: "Who creates teacher and student accounts?",
    answer:
      "School admin, one by one or in bulk via CSV. Each new account receives an email with an initial password, and students can change it after signing in.",
  },
  {
    question: "How about lesson videos?",
    answer:
      "Teachers upload videos to YouTube then paste the link into the lesson. Students watch directly in LerniaLMS and their progress is recorded.",
  },
  {
    question: "What is the file size limit?",
    answer:
      "Direct uploads are limited to 2 MB per file. For larger files, paste a Google Drive link.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Yes. The Free plan includes 10 students, 1 teacher, and 1 admin with no credit card required.",
  },
  {
    question: "Can it be used on mobile?",
    answer: "Yes, via the mobile browser. A native mobile app is on the roadmap.",
  },
];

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
