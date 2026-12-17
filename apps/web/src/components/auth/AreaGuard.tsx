"use client";

import type { Role } from "@lernialms/shared";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AuthLoading } from "@/components/auth/AuthLoading";
import { useAuth } from "@/lib/auth";
import { getSchoolSlug } from "@/lib/api";
import { redirectToDashboard } from "@/lib/redirect";

/**
 * Central guard for a private area. One role owns each area:
 *   /app -> ADMIN, /sys-admin -> SUPERADMIN,
 *   /teacher -> TEACHER, /student -> STUDENT.
 * The API keeps its own RBAC checks; this only keeps the UI shell closed.
 */
export function loginPathForRole(role: Role): string {
  if (role === "TEACHER") return "/teacher/login";
  if (role === "STUDENT") return "/student/login";
  return "/login";
}

type AreaGuardProps = {
  role: Role;
  children: ReactNode;
};

export function AreaGuard({ role, children }: AreaGuardProps) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const loginPath = loginPathForRole(role);
  // The login page lives inside the same area folder, so it must stay open.
  const isLoginPage =
    pathname === loginPath || pathname.startsWith(`${loginPath}/`);

  useEffect(() => {
    if (!ready || isLoginPage) return;

    if (!user) {
      router.replace(`${loginPath}?next=${encodeURIComponent(pathname)}`);
      return;
    }

    // Teachers and students belong to one school portal only. On localhost
    // getSchoolSlug() is null for everyone, so local development is allowed.
    if (role === "TEACHER" || role === "STUDENT") {
      const slug = getSchoolSlug();
      if (slug !== null && user.schoolSlug !== slug) {
        router.replace(loginPath);
        return;
      }
    }

    if (user.role !== role) {
      redirectToDashboard(user.role, router);
    }
  }, [ready, isLoginPage, user, role, loginPath, pathname, router]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const slug = getSchoolSlug();
  const wrongArea =
    !ready ||
    !user ||
    user.role !== role ||
    ((role === "TEACHER" || role === "STUDENT") &&
      slug !== null &&
      user.schoolSlug !== slug);

  if (wrongArea) {
    return <AuthLoading />;
  }

  return <>{children}</>;
}
