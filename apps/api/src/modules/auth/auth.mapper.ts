import type { UserProfile } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

export type UserWithSchool = Prisma.UserGetPayload<{
  include: { school: true };
}> & {
  class?: { id: string; name: string } | null;
};

export function toUserProfile(user: UserWithSchool): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserProfile["role"],
    status: user.status as UserProfile["status"],
    preferredLocale:
      ((user as any).preferredLocale as UserProfile["preferredLocale"]) ?? "id",
    schoolId: user.schoolId,
    schoolName: user.school?.name ?? null,
    schoolSlug: user.school?.slug ?? null,
    avatarUrl: user.avatarUrl,
    classId: user.classId,
    className: user.class?.name ?? null,
    studentCode: user.studentCode,
    teacherCode: (user as any).teacherCode ?? null,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt.toISOString(),
    phone: (user as any).phone ?? null,
    bio: (user as any).bio ?? null,
    address: (user as any).address ?? null,
    parentName: (user as any).parentName ?? null,
    previousSchool: (user as any).previousSchool ?? null,
    entryYear: (user as any).entryYear ?? null,
    graduatedAt: user.graduatedAt?.toISOString() ?? null,
  };
}
