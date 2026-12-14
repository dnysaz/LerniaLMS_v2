export type SchoolUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  preferredLocale?: string | null;
  schoolName?: string | null;
  classId?: string | null;
  className?: string | null;
  studentCode?: string | null;
  teacherCode?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  address?: string | null;
  parentName?: string | null;
  previousSchool?: string | null;
  entryYear?: number | null;
  graduatedAt?: string | null;
  emailVerifiedAt?: string | null;
  createdAt?: string | null;
};

export type SchoolClass = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  maxStudents: number | null;
  isActive: boolean;
  schoolId: string;
  homeroomTeacherId: string | null;
  homeroomTeacherName: string | null;
  // Subject teachers assigned to this class. Separate from the homeroom
  // teacher above.
  teacherIds?: string[];
  teacherNames?: string[];
  studentCount: number;
  scheduleDays?: number[];
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** Penerjemah dari next-intl (`useTranslations`), dipakai helper di bawah. */
export type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/**
 * Turns the provider error returned by the API into one short line for the
 * admin notice, so a failed send states the real reason (bad key, blocked IP,
 * unverified sender) instead of only "not configured".
 */
export function emailFailureNote(t: Translate, error?: string | null): string {
  const base = t("emailCouldNotBeSent");

  if (!error) {
    return `${base} ${t("emailDeliveryNotConfigured")}`;
  }

  const clean = error.replace(/\s+/g, " ").trim();
  return `${base} ${clean.length > 240 ? `${clean.slice(0, 240)}…` : clean}`;
}

export function statusLabel(t: Translate, status: string): string {
  if (status === "ACTIVE") return t("statusActive");
  if (status === "INVITED") return t("statusInvited");
  if (status === "GRADUATED") return t("statusGraduated");
  return t("statusSuspended");
}

export function statusTone(status: string): "green" | "sun" | "red" | "neutral" {
  if (status === "ACTIVE") return "green";
  if (status === "INVITED") return "sun";
  if (status === "GRADUATED") return "neutral";
  return "red";
}

export function capacityLabel(t: Translate, classroom: SchoolClass): string {
  if (classroom.maxStudents === null)
    return t("enrolledCount", { count: classroom.studentCount });
  return `${classroom.studentCount} / ${classroom.maxStudents}`;
}

export function isPendingStudentCode(code: string | null | undefined): boolean {
  return Boolean(code?.startsWith("std-pending-"));
}
