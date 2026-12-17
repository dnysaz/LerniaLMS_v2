"use client";

import type { Role } from "@lernialms/shared";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AuthLoading } from "@/components/auth/AuthLoading";
import { loginPathForRole } from "@/components/auth/AreaGuard";
import { useAuth } from "@/lib/auth";
import { getSchoolSlug } from "@/lib/api";
import { redirectToDashboard } from "@/lib/redirect";

type RequireAuthProps = {
  role: Role;
  children: ReactNode;
};

export function RequireAuth({ role, children }: RequireAuthProps) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) {
      return;
    }

    if (!user) {
      router.replace(
        `${loginPathForRole(role)}?next=${encodeURIComponent(pathname)}`,
      );
      return;
    }

    // Teachers/students belong to one school portal only. A session from
    // another school, or from the main site with no slug, must not open
    // this area. On localhost getSchoolSlug() is null for everyone, so
    // local development is not blocked.
    if (role === "TEACHER" || role === "STUDENT") {
      const slug = getSchoolSlug();
      if (slug && user.schoolSlug !== slug) {
        router.replace("/");
        return;
      }
    }

    if (user.role !== role) {
      redirectToDashboard(user.role, router);
    }
  }, [ready, user, role, pathname, router]);

  const slugMismatch =
    ready &&
    user &&
    (role === "TEACHER" || role === "STUDENT") &&
    (() => {
      const slug = getSchoolSlug();
      return slug !== null && user.schoolSlug !== slug;
    })();

  if (!ready || !user || user.role !== role || slugMismatch) {
    return <AuthLoading />;
  }

  return <>{children}</>;
}
