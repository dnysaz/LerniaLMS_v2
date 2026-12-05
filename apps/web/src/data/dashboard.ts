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
    label: "Main",
    items: [
      { label: "Overview", icon: "home", href: "/app" },
      { label: "Classes", icon: "school", href: "/app/classes" },
      { label: "Students", icon: "users", href: "/app/students" },
      { label: "Teachers", icon: "user", href: "/app/teachers" },
    ],
  },
  {
    label: "Academic",
    items: [
      { label: "Curriculum", icon: "book", href: "/app/curriculum" },
      { label: "Quizzes & assignments", icon: "quiz", href: "/app/quizzes" },
      { label: "Attendance monitoring", icon: "calendar", href: "/app/attendance" },
    ],
  },
  {
    label: "Schools",
    items: [
      { label: "Announcements", icon: "mega", href: "/app/announcements" },
      { label: "Analytics", icon: "chart", href: "/app/analytics" },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Plans & billing", icon: "shield", href: "/app/plans" },
      { label: "Payments", icon: "download", href: "/app/payments" },
      { label: "Institution profile", icon: "school", href: "/app/profile" },
      { label: "School portal", icon: "globe", href: "/app/school-site" },
      { label: "Admin settings", icon: "sliders", href: "/app/settings" },
    ],
  },
];

export const teacherNav: DashboardNavSection[] = [
  {
    label: "Main",
    items: [
      { label: "Overview", icon: "home", href: "/teacher" },
      { label: "My courses", icon: "book", href: "/teacher/courses" },
      { label: "Quizzes & assignments", icon: "quiz", href: "/teacher/quizzes" },
      { label: "Reports", icon: "chart", href: "/teacher/reports" },
      {
        label: "Grading",
        icon: "quiz",
        href: "/teacher/grading",
      },
    ],
  },
  {
    label: "Classes",
    items: [
      { label: "Classes", icon: "school", href: "/teacher/classes" },
      { label: "Schedule", icon: "calendar", href: "/teacher/schedule" },
      { label: "Attendance", icon: "ok", href: "/teacher/attendance" },
      { label: "Announcements", icon: "mega", href: "/teacher/announcements" },
    ],
  },
  {
    label: "Others",
    items: [
      { label: "Students", icon: "users", href: "/teacher/students" },
      { label: "Analytics", icon: "chart", href: "/teacher/analytics" },
    ],
  },
];

export const studentNav: DashboardNavSection[] = [
  {
    label: "Home",
    items: [{ label: "Dashboard", icon: "home", href: "/student" }],
  },
  {
    label: "Classes",
    items: [
      { label: "My classes", icon: "school", href: "/student/classes" },
    ],
  },
  {
    label: "Others",
    items: [
      { label: "Schedule", icon: "calendar", href: "/student/schedule" },
      { label: "Grades", icon: "chart", href: "/student/grades" },
      { label: "Certificates", icon: "award", href: "/student/certificates" },
      { label: "Announcements", icon: "mega", href: "/student/announcements" },
      { label: "Profile", icon: "user", href: "/student/profile" },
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
    label: "Platform",
    items: [
      { label: "Overview", icon: "home", href: "/sys-admin" },
      {
        label: "Schools",
        icon: "school",
        href: "/sys-admin/schools",
      },
      { label: "Users", icon: "users", href: "/sys-admin/users" },
    ],
  },
  {
    label: "Business",
    items: [
      { label: "Plans & billing", icon: "shield", href: "/sys-admin/plans" },
      {
        label: "Custom pricing",
        icon: "chart",
        href: "/sys-admin/custom-pricing",
      },
      { label: "Revenue", icon: "chart", href: "/sys-admin/revenue" },
      { label: "Activity", icon: "mega", href: "/sys-admin/activity" },
    ],
  },
  {
    label: "System",
    items: [
      {
        label: "Platform health",
        icon: "ok",
        href: "/sys-admin/health",
      },
      { label: "Settings", icon: "sliders", href: "/sys-admin/settings" },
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
