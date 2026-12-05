import type { Role } from "@lernialms/shared";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  schoolId: string | null;
  schoolName: string | null;
  avatarUrl: string | null;
  classId: string | null;
};

export type JwtPayload = {
  sub: string;
  role: Role;
  schoolId: string | null;
};

export type SessionMeta = {
  ip?: string;
  userAgent?: string;
  schoolSlug?: string;
};
