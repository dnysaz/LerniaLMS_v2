"use client";

import type { Role } from "@lernialms/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { adminNav, studentNav, superadminNav, teacherNav } from "@/data/dashboard";

import { Badge, Progress } from "./Primitives";
import { AdminPlanSidebarCard } from "./AdminPlanSidebarCard";
import { DashboardShell } from "./DashboardShell";
import { EmailDeliveryBanner } from "./EmailDeliveryBanner";

type RoleConfig = {
  label: string;
  eyebrow: string;
  nav: typeof adminNav;
};

const ROLE_CONFIG: Record<Role, RoleConfig> = {
  SUPERADMIN: {
    label: "Superadmin",
    eyebrow: "Superadmin dashboard",
    nav: superadminNav,
  },
  ADMIN: { label: "School admin", eyebrow: "Admin dashboard", nav: adminNav },
  TEACHER: { label: "Teachers", eyebrow: "Teacher dashboard", nav: teacherNav },
  STUDENT: { label: "Students", eyebrow: "Student dashboard", nav: studentNav },
};

type RoleDashboardPageProps = {
  role: Role;
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
};

export function RoleDashboardPage({
  role,
  title,
  subtitle,
  actions,
  children,
}: RoleDashboardPageProps) {
  const config = ROLE_CONFIG[role];

  return (
    <DashboardShell
      role={role}
      roleLabel={config.label}
      nav={config.nav}
      eyebrow={config.eyebrow}
      title={title}
      subtitle={subtitle}
      actions={actions}
      sidebarCard={role === "ADMIN" ? <AdminPlanSidebarCard /> : <RoleSidebarCard role={role} />}
    >
      {role === "ADMIN" ? <EmailDeliveryBanner /> : null}
      {children}
    </DashboardShell>
  );
}

function RoleSidebarCard({ role }: { role: Role }) {
  if (role === "ADMIN") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">No active plan</p>
          <Badge tone="violet">Inactive</Badge>
        </div>
        <Progress value={0} className="mt-2.5" />
        <p className="mt-1.5 text-[11px] text-mute">0 / 0 students</p>
        <Link
          href="/app/plans"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline">
          Manage plan →
        </Link>
      </div>
    );
  }

  if (role === "TEACHER") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">Next class</p>
          <Badge tone="brand">—</Badge>
        </div>
        <p className="mt-2 text-sm font-bold">No upcoming class</p>
        <p className="text-[11px] text-mute">Your schedule is empty.</p>
        <Link
          href="/teacher/schedule"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
        >
          View schedule →
        </Link>
      </div>
    );
  }

  if (role === "STUDENT") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">Learning streak</p>
          <Badge tone="sun">0 days</Badge>
        </div>
        <Progress value={0} tone="sun" className="mt-2.5" />
        <p className="mt-1.5 text-[11px] text-mute">
          Start learning to build your streak.
        </p>
        <Link
          href="/student/classes"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
        >
          Continue learning →
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-alt/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold">Revenue target</p>
        <Badge tone="green">Rp0</Badge>
      </div>
      <p className="f mt-1.5 text-lg font-bold leading-none">Rp0</p>
      <Progress value={0} tone="green" className="mt-2.5" />
      <p className="mt-1.5 text-[11px] text-mute">
        No revenue recorded this month
      </p>
      <Link
        href="/sys-admin/revenue"
        className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
      >
        View revenue →
      </Link>
    </div>
  );
}
