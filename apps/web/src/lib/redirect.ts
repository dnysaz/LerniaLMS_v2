import { dashboardPathForRole, type Role } from "@lernialms/shared";

type Router = {
  replace: (url: string) => void;
};

const ROLE_PREFIX: Record<Role, string | null> = {
  SUPERADMIN: "/sys-admin",
  ADMIN: "/app",
  TEACHER: "/teacher",
  STUDENT: "/student",
};

function navigate(target: string, router: Router): void {
  if (target.startsWith("http")) {
    window.location.assign(target);
    return;
  }

  router.replace(target);
}

export function redirectToDashboard(role: Role, router: Router): void {
  navigate(dashboardPathForRole(role), router);
}

/** Only allow `next` when it stays within the user's role area. */
export function redirectAfterAuth(
  role: Role,
  next: string | null,
  router: Router,
): void {
  const prefix = ROLE_PREFIX[role];

  if (next && prefix && (next === prefix || next.startsWith(`${prefix}/`))) {
    router.replace(next);
    return;
  }

  redirectToDashboard(role, router);
}
