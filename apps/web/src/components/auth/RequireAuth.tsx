"use client";

import type { Role } from "@lernialms/shared";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { AuthLoading } from "@/components/auth/AuthLoading";
import { useAuth } from "@/lib/auth";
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
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (user.role !== role) {
      redirectToDashboard(user.role, router);
    }
  }, [ready, user, role, pathname, router]);

  if (!ready || !user || user.role !== role) {
    return <AuthLoading />;
  }

  return <>{children}</>;
}
