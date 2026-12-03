export type SchoolUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  schoolName?: string | null;
  classId?: string | null;
  className?: string | null;
  studentCode?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  address?: string | null;
  parentName?: string | null;
  previousSchool?: string | null;
  entryYear?: number | null;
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
  studentCount: number;
  scheduleDays?: number[];
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export const EMAIL_PENDING_COPY =
  "Email delivery is not configured, so this message could not be sent. Add a Brevo API key to the API environment, then try again.";

/**
 * Turns the provider error returned by the API into one short line for the
 * admin notice, so a failed send states the real reason (bad key, blocked IP,
 * unverified sender) instead of only "not configured".
 */
export function emailFailureNote(error?: string | null): string {
  const base = "The email could not be sent.";

  if (!error) {
    return `${base} ${EMAIL_PENDING_COPY}`;
  }

  const clean = error.replace(/\s+/g, " ").trim();
  return `${base} ${clean.length > 240 ? `${clean.slice(0, 240)}…` : clean}`;
}

export function statusLabel(status: string): string {
  if (status === "ACTIVE") return "Active";
  if (status === "INVITED") return "Invited";
  return "Suspended";
}

export function statusTone(status: string): "green" | "sun" | "red" {
  if (status === "ACTIVE") return "green";
  if (status === "INVITED") return "sun";
  return "red";
}

export function capacityLabel(classroom: SchoolClass): string {
  if (classroom.maxStudents === null) return `${classroom.studentCount} enrolled`;
  return `${classroom.studentCount} / ${classroom.maxStudents}`;
}

export function isPendingStudentCode(code: string | null | undefined): boolean {
  return Boolean(code?.startsWith("std-pending-"));
}
