"use client";

import type { Role } from "@lernialms/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { adminNav, studentNav, superadminNav, teacherNav } from "@/data/dashboard";

import { Badge, Progress } from "./Primitives";
import { AdminPlanSidebarCard } from "./AdminPlanSidebarCard";
import { DashboardShell } from "./DashboardShell";
import { EmailDeliveryBanner } from "./EmailDeliveryBanner";

const ROLE_NAV: Record<Role, typeof adminNav> = {
  SUPERADMIN: superadminNav,
  ADMIN: adminNav,
  TEACHER: teacherNav,
  STUDENT: studentNav,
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
  const t = useTranslations("shell");
  const nav = ROLE_NAV[role];

  return (
    <DashboardShell
      role={role}
      roleLabel={t(`roles.${role}`)}
      nav={nav}
      eyebrow={t(`eyebrows.${role}`)}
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
  const t = useTranslations("shell.sidebar");

  if (role === "ADMIN") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">{t("noActivePlan")}</p>
          <Badge tone="violet">{t("inactive")}</Badge>
        </div>
        <Progress value={0} className="mt-2.5" />
        <p className="mt-1.5 text-[11px] text-mute">{t("studentsCount", { used: 0, limit: 0 })}</p>
        <Link
          href="/app/plans"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline">
          {t("managePlan")}
        </Link>
      </div>
    );
  }

  if (role === "TEACHER") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">{t("nextClass")}</p>
          <Badge tone="brand">—</Badge>
        </div>
        <p className="mt-2 text-sm font-bold">{t("noUpcomingClass")}</p>
        <p className="text-[11px] text-mute">{t("emptySchedule")}</p>
        <Link
          href="/teacher/schedule"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
        >
          {t("viewSchedule")}
        </Link>
      </div>
    );
  }

  if (role === "STUDENT") {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">{t("streak")}</p>
          <Badge tone="sun">{t("days", { count: 0 })}</Badge>
        </div>
        <Progress value={0} tone="sun" className="mt-2.5" />
        <p className="mt-1.5 text-[11px] text-mute">
          {t("startLearning")}
        </p>
        <Link
          href="/student/classes"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
        >
          {t("continueLearning")}
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-alt/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold">{t("revenueTarget")}</p>
        <Badge tone="green">Rp0</Badge>
      </div>
      <p className="f mt-1.5 text-lg font-bold leading-none">Rp0</p>
      <Progress value={0} tone="green" className="mt-2.5" />
      <p className="mt-1.5 text-[11px] text-mute">
        {t("noRevenue")}
      </p>
      <Link
        href="/sys-admin/revenue"
        className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
      >
        {t("viewRevenue")}
      </Link>
    </div>
  );
}
