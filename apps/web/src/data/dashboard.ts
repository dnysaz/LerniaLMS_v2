import type { IconName } from "@/components/ui/Icon";

export type Tone = "brand" | "sun" | "green" | "violet" | "red";

export type DashboardStat = {
  label: string;
  value: string;
  caption: string;
  icon: IconName;
  tone: Tone;
  trend?: { value: string; direction: "up" | "down" | "flat" };
};

export type DashboardNavItem = {
  label: string;
  icon: IconName;
  href: string;
  badge?: string;
  active?: boolean;
};

export type DashboardNavSection = {
  label: string;
  items: DashboardNavItem[];
};

export type BarDatum = {
  label: string;
  value: number;
  display?: string;
};

export type AdminDashboardData = {
  stats: DashboardStat[];
  enrollment: {
    title: string;
    description: string;
    total: string;
    change: string;
    bars: BarDatum[];
  };
  plan: {
    name: string;
    price: string;
    estimate: string;
    renews: string;
    students: { used: number; limit: number };
    teachers: { used: number; limit: number };
  };
  attendance: {
    total: number;
    segments: { label: string; value: number; tone: Tone }[];
  };
  approvals: {
    name: string;
    detail: string;
    time: string;
    initials: string;
    icon: IconName;
    tone: Tone;
  }[];
  activity: {
    title: string;
    detail: string;
    time: string;
    icon: IconName;
    tone: Tone;
  }[];
  classes: {
    name: string;
    subject: string;
    teacher: string;
    students: number;
    progress: number;
  }[];
};

export type TeacherDashboardData = {
  stats: DashboardStat[];
  schedule: {
    start: string;
    end: string;
    title: string;
    className: string;
    room: string;
    status: "done" | "live" | "next";
  }[];
  grading: {
    name: string;
    initials: string;
    work: string;
    className: string;
    submitted: string;
    status: "New" | "Partial" | "Revision";
  }[];
  courses: {
    title: string;
    className: string;
    students: number;
    progress: number;
    lessons: string;
    icon: IconName;
  }[];
  attendance: {
    total: number;
    segments: { label: string; value: number; tone: Tone }[];
  };
  announcement: {
    title: string;
    body: string;
    time: string;
    audience: string;
  };
};

export type StudentDashboardData = {
  stats: DashboardStat[];
  current: {
    course: string;
    teacher: string;
    progress: number;
    nextLesson: string;
    lessons: string;
    icon: IconName;
  };
  courses: {
    title: string;
    className: string;
    teacher: string;
    progress: number;
    lessons: string;
    icon: IconName;
  }[];
  deadlines: {
    title: string;
    course: string;
    due: string;
    type: "Quizzes" | "Assignments" | "Presentation";
    urgent?: boolean;
  }[];
  schedule: {
    time: string;
    title: string;
    teacher: string;
    room: string;
  }[];
  grades: {
    course: string;
    score: number;
    grade: string;
    trend: "up" | "down" | "flat";
  }[];
  achievements: {
    title: string;
    detail: string;
    icon: IconName;
    tone: Tone;
  }[];
};

export type SuperadminDashboardData = {
  stats: DashboardStat[];
  revenue: {
    title: string;
    description: string;
    total: string;
    change: string;
    bars: BarDatum[];
  };
  plans: {
    total: number;
    segments: { label: string; value: number; tone: Tone }[];
    detail: { label: string; value: string; tone: Tone }[];
  };
  schools: {
    name: string;
    city: string;
    plan: string;
    planTone: Tone;
    students: number;
    teachers: number;
    mrr: string;
    status: "Active" | "Trial" | "Pending";
  }[];
  pending: {
    name: string;
    detail: string;
    time: string;
    tone: Tone;
  }[];
  health: {
    label: string;
    value: string;
    status: "ok" | "warn";
  }[];
  activity: {
    title: string;
    detail: string;
    time: string;
    tone: Tone;
    icon: IconName;
  }[];
};

export const adminNav: DashboardNavSection[] = [
  {
    label: "main",
    items: [
      { label: "overview", icon: "home", href: "/app" },
      { label: "classes", icon: "school", href: "/app/classes" },
      { label: "students", icon: "users", href: "/app/students" },
      { label: "teachers", icon: "user", href: "/app/teachers" },
    ],
  },
  {
    label: "academic",
    items: [
      { label: "curriculum", icon: "book", href: "/app/curriculum" },
      { label: "quizzes", icon: "quiz", href: "/app/quizzes" },
      { label: "attendanceMonitoring", icon: "calendar", href: "/app/attendance" },
    ],
  },
  {
    label: "schools",
    items: [
      { label: "announcements", icon: "mega", href: "/app/announcements" },
      { label: "analytics", icon: "chart", href: "/app/analytics" },
    ],
  },
  {
    label: "settings",
    items: [
      { label: "plans", icon: "shield", href: "/app/plans" },
      { label: "payments", icon: "download", href: "/app/payments" },
      { label: "institutionProfile", icon: "school", href: "/app/profile" },
      { label: "schoolPortal", icon: "globe", href: "/app/school-site" },
      { label: "adminSettings", icon: "sliders", href: "/app/settings" },
      { label: "activityLog", icon: "file-text", href: "/app/activity-log" },
    ],
  },
];

export const teacherNav: DashboardNavSection[] = [
  {
    label: "main",
    items: [
      { label: "overview", icon: "home", href: "/teacher" },
      { label: "myCourses", icon: "book", href: "/teacher/courses" },
      { label: "quizzes", icon: "quiz", href: "/teacher/quizzes" },
      { label: "reports", icon: "chart", href: "/teacher/reports" },
      {
        label: "grading",
        icon: "quiz",
        href: "/teacher/grading",
      },
    ],
  },
  {
    label: "classes",
    items: [
      { label: "classes", icon: "school", href: "/teacher/classes" },
      { label: "schedule", icon: "calendar", href: "/teacher/schedule" },
      { label: "attendance", icon: "ok", href: "/teacher/attendance" },
      { label: "announcements", icon: "mega", href: "/teacher/announcements" },
    ],
  },
  {
    label: "others",
    items: [
      { label: "students", icon: "users", href: "/teacher/students" },
      { label: "analytics", icon: "chart", href: "/teacher/analytics" },
      { label: "profile", icon: "user", href: "/teacher/profile" },
    ],
  },
];

export const studentNav: DashboardNavSection[] = [
  {
    label: "home",
    items: [{ label: "dashboard", icon: "home", href: "/student" }],
  },
  {
    label: "classes",
    items: [
      { label: "myClasses", icon: "school", href: "/student/classes" },
    ],
  },
  {
    label: "others",
    items: [
      { label: "schedule", icon: "calendar", href: "/student/schedule" },
      { label: "grades", icon: "chart", href: "/student/grades" },
      { label: "certificates", icon: "award", href: "/student/certificates" },
      { label: "announcements", icon: "mega", href: "/student/announcements" },
      { label: "profile", icon: "user", href: "/student/profile" },
    ],
  },
];

export const adminDashboard: AdminDashboardData = {
  stats: [
    {
      label: "Students active",
      value: "0",
      caption: "no students yet",
      icon: "users",
      tone: "brand",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Teachers",
      value: "0",
      caption: "no teachers yet",
      icon: "cap",
      tone: "violet",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Classes active",
      value: "0",
      caption: "no classes yet",
      icon: "school",
      tone: "sun",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Attendance this month",
      value: "0%",
      caption: "no attendance records",
      icon: "ok",
      tone: "green",
      trend: { value: "No data yet", direction: "flat" },
    },
  ],
  enrollment: {
    title: "New student registration",
    description: "Last six months",
    total: "0 students",
    change: "No data yet",
    bars: [],
  },
  plan: {
    name: "No active plan",
    price: "Rp0 / student / month",
    estimate: "Rp0 / month",
    renews: "—",
    students: { used: 0, limit: 0 },
    teachers: { used: 0, limit: 0 },
  },
  attendance: {
    total: 0,
    segments: [],
  },
  approvals: [],
  activity: [],
  classes: [],
};

export const teacherDashboard: TeacherDashboardData = {
  stats: [
    {
      label: "Classes taught",
      value: "0",
      caption: "no classes assigned",
      icon: "school",
      tone: "brand",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Students",
      value: "0",
      caption: "no students yet",
      icon: "users",
      tone: "violet",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Pending grading",
      value: "0",
      caption: "nothing to grade",
      icon: "inbox",
      tone: "sun",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Average grade",
      value: "0",
      caption: "no grades recorded",
      icon: "chart",
      tone: "green",
      trend: { value: "No data yet", direction: "flat" },
    },
  ],
  schedule: [],
  grading: [],
  courses: [],
  attendance: {
    total: 0,
    segments: [],
  },
  announcement: {
    title: "No announcements",
    body: "Announcements you publish will appear here.",
    time: "—",
    audience: "—",
  },
};

export const studentDashboard: StudentDashboardData = {
  stats: [
    {
      label: "Courses active",
      value: "0",
      caption: "no courses yet",
      icon: "book",
      tone: "brand",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Learning progress",
      value: "0%",
      caption: "of all courses",
      icon: "chart",
      tone: "violet",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Due this week",
      value: "0",
      caption: "no upcoming deadlines",
      icon: "clock",
      tone: "sun",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Average grade",
      value: "0",
      caption: "no grades recorded",
      icon: "award",
      tone: "green",
      trend: { value: "No data yet", direction: "flat" },
    },
  ],
  current: {
    course: "No active course",
    teacher: "—",
    progress: 0,
    nextLesson: "No lessons yet",
    lessons: "0 of 0 sessions completed",
    icon: "chart",
  },
  courses: [],
  deadlines: [],
  schedule: [],
  grades: [],
  achievements: [],
};

export const superadminNav: DashboardNavSection[] = [
  {
    label: "platform",
    items: [
      { label: "overview", icon: "home", href: "/sys-admin" },
      {
        label: "schools",
        icon: "school",
        href: "/sys-admin/schools",
      },
      { label: "users", icon: "users", href: "/sys-admin/users" },
    ],
  },
  {
    label: "business",
    items: [
      { label: "plans", icon: "shield", href: "/sys-admin/plans" },
      {
        label: "customPricing",
        icon: "chart",
        href: "/sys-admin/custom-pricing",
      },
      { label: "revenue", icon: "chart", href: "/sys-admin/revenue" },
      { label: "activity", icon: "mega", href: "/sys-admin/activity" },
    ],
  },
  {
    label: "system",
    items: [
      {
        label: "platformHealth",
        icon: "ok",
        href: "/sys-admin/health",
      },
      { label: "settings", icon: "sliders", href: "/sys-admin/settings" },
    ],
  },
];

export const superadminDashboard: SuperadminDashboardData = {
  stats: [
    {
      label: "Schools active",
      value: "0",
      caption: "no schools yet",
      icon: "school",
      tone: "brand",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Registered students",
      value: "0",
      caption: "across all schools",
      icon: "users",
      tone: "violet",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Teachers",
      value: "0",
      caption: "across all schools",
      icon: "cap",
      tone: "sun",
      trend: { value: "No data yet", direction: "flat" },
    },
    {
      label: "Revenue this month",
      value: "Rp0",
      caption: "no payments yet",
      icon: "chart",
      tone: "green",
      trend: { value: "No data yet", direction: "flat" },
    },
  ],
  revenue: {
    title: "Subscription revenue",
    description: "Last six months",
    total: "Rp0",
    change: "No data yet",
    bars: [],
  },
  plans: {
    total: 0,
    segments: [],
    detail: [],
  },
  schools: [],
  pending: [],
  health: [
    { label: "API & gateway", value: "Operational", status: "ok" },
    { label: "PostgreSQL", value: "Connected", status: "ok" },
  ],
  activity: [],
};
