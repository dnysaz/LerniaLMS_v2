export * from "./embed.js";

export const ROLES = ["SUPERADMIN", "ADMIN", "TEACHER", "STUDENT"] as const;

export type Role = (typeof ROLES)[number];

export const UI_LOCALES = ["id", "en"] as const;

export type UiLocale = (typeof UI_LOCALES)[number];

export const DASHBOARD_PATH: Record<Role, string> = {
  SUPERADMIN: "/sys-admin",
  ADMIN: "/app",
  TEACHER: "/teacher",
  STUDENT: "/student",
};

export function dashboardPathForRole(role: Role): string {
  return DASHBOARD_PATH[role];
}

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "INVITED" | "ACTIVE" | "SUSPENDED" | "GRADUATED";
  /** ISO timestamp when the student finished school, null otherwise. */
  graduatedAt?: string | null;
  /** UI language; defaults to Indonesian. */
  preferredLocale?: UiLocale;
  schoolId: string | null;
  schoolName: string | null;
  /** School subdomain slug (`{schoolSlug}.lernialms.com`), null for platform accounts. */
  schoolSlug?: string | null;
  avatarUrl: string | null;
  classId?: string | null;
  className?: string | null;
  studentCode?: string | null;
  teacherCode?: string | null;
  /** ISO timestamp of email confirmation, null when still unverified. */
  emailVerifiedAt?: string | null;
  /** True while the account still uses the shared first password. */
  mustChangePassword?: boolean;
  /** ISO timestamp when the account was created. */
  createdAt?: string;
  phone?: string | null;
  bio?: string | null;
  address?: string | null;
  parentName?: string | null;
  previousSchool?: string | null;
  entryYear?: number | null;
};

export type AuthSession = {
  accessToken: string;
  user: UserProfile;
  /** Only present on register: the confirmation email could not be sent. */
  verificationEmailPending?: boolean;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};
