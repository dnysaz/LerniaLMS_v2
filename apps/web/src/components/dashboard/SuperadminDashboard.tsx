"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon, type IconName } from "@/components/ui/Icon";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  Badge,
  BarChart,
  Donut,
  InitialsAvatar,
  Legend,
  Progress,
  SectionCard,
  StatCard,
  cx,
} from "@/components/dashboard/Primitives";
import type { BarDatum, DashboardStat, Tone } from "@/data/dashboard";
import { superadminNav } from "@/data/dashboard";
import { analyticsApi, type PlatformAnalytics } from "@/lib/api";
import { useAuth } from "@/lib/auth";

type SchoolStatus = "Active" | "Trial" | "Pending" | "Expired";

const schoolStatusTone: Record<SchoolStatus, Tone> = {
  Active: "green",
  Trial: "sun",
  Pending: "violet",
  Expired: "red",
};

const planTones: Tone[] = ["brand", "violet", "sun", "green"];
const REVENUE_VISIBLE_KEY = "lernialms:sysadmin:revenue-visible";

const activityMeta: Record<
  PlatformAnalytics["activity"][number]["type"],
  { icon: IconName; tone: Tone }
> = {
  school: { icon: "school", tone: "brand" },
  user: { icon: "user", tone: "violet" },
  invoice: { icon: "download", tone: "green" },
  pricing: { icon: "chart", tone: "sun" },
  class: { icon: "school", tone: "brand" },
};

function rupiah(value: number): string {
  return `Rp${value.toLocaleString("en-US")}`;
}

function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

function timeAgo(value: string): string {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return "—";

  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604_800) return `${Math.floor(seconds / 86_400)}d ago`;
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function changeLabel(current: number, previous: number): string {
  if (previous === 0) {
    return current > 0 ? "New this month" : "No revenue yet";
  }
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change >= 0 ? "+" : ""}${change}% vs last month`;
}

export function SuperadminDashboard() {
  const { user, accessToken: token, ready } = useAuth();
  const [data, setData] = useState<PlatformAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRevenue, setShowRevenue] = useState(true);
  const [revenuePreferenceReady, setRevenuePreferenceReady] = useState(false);

  useEffect(() => {
    try {
      setShowRevenue(
        window.localStorage.getItem(REVENUE_VISIBLE_KEY) !== "hidden",
      );
    } catch {
      // localStorage may be blocked; keep the default visible state.
    } finally {
      setRevenuePreferenceReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!token) {
      setError("Your session is not available. Please sign in again.");
      return;
    }

    let active = true;
    setError(null);
    analyticsApi
      .platform(token)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: any) => {
        if (active) {
          setError(err?.message ?? "Failed to load platform analytics.");
        }
      });

    return () => {
      active = false;
    };
  }, [ready, token]);

  const totals = data?.totals;
  const mrr = data?.mrr ?? 0;
  const thisMonth = data?.revenue.thisMonth ?? 0;
  const lastMonth = data?.revenue.lastMonth ?? 0;
  const revenueChange = changeLabel(thisMonth, lastMonth);
  const bars: BarDatum[] =
    data?.revenue.bars.map((bar) => ({
      label: monthLabel(bar.month),
      value: bar.total,
      display: rupiah(bar.total),
    })) ?? [];
  const planSegments =
    data?.plans.map((plan, index) => ({
      label: plan.name,
      value: plan.schoolCount,
      tone: planTones[index % planTones.length] ?? "brand",
    })) ?? [];
  const planDetail =
    data?.plans.map((plan, index) => ({
      label: plan.name,
      value: `${plan.schoolCount} school${plan.schoolCount === 1 ? "" : "s"}`,
      tone: planTones[index % planTones.length] ?? "brand",
    })) ?? [];
  const revenueHidden = revenuePreferenceReady && !showRevenue;
  const revenueValue = revenueHidden ? "Rp.**.***.***" : rupiah(thisMonth);
  const revenueCaption = revenueHidden
    ? "MRR Rp.**.***.***"
    : `MRR ${rupiah(mrr)}`;
  const activeSchools = totals?.activeSubscriptions ?? 0;
  const registeredSchools = totals?.schools ?? 0;
  const subscriptionPercent = registeredSchools
    ? Math.round((activeSchools / registeredSchools) * 100)
    : 0;
  const stats: DashboardStat[] = [
    {
      label: "Schools active",
      value: String(activeSchools),
      caption: `${registeredSchools} registered`,
      icon: "school",
      tone: "brand",
      trend: {
        value: `${subscriptionPercent}% subscribed`,
        direction: "flat",
      },
    },
    {
      label: "Registered students",
      value: (totals?.students ?? 0).toLocaleString("en-US"),
      caption: "across all schools",
      icon: "users",
      tone: "violet",
      trend: {
        value: `${registeredSchools} school${registeredSchools === 1 ? "" : "s"}`,
        direction: "flat",
      },
    },
    {
      label: "Teachers",
      value: (totals?.teachers ?? 0).toLocaleString("en-US"),
      caption: "across all schools",
      icon: "cap",
      tone: "sun",
      trend: { value: "Active accounts", direction: "flat" },
    },
    {
      label: "Revenue this month",
      value: revenueValue,
      caption: revenueCaption,
      icon: "chart",
      tone: "green",
      trend: {
        value: revenueChange,
        direction:
          thisMonth === lastMonth ? "flat" : thisMonth > lastMonth ? "up" : "down",
      },
    },
  ];

  const schools = (data?.schools ?? []).map((school, index) => {
    const status: SchoolStatus =
      school.subscriptionStatus === "ACTIVE"
        ? "Active"
        : school.subscriptionStatus
          ? "Expired"
          : "Pending";

    return {
      id: school.id,
      name: school.name,
      city: school.slug,
      plan: school.planName,
      planTone: planTones[index % planTones.length] ?? "brand",
      students: school.students,
      teachers: school.teachers,
      mrr: rupiah(school.planPrice * school.planMaxStudents),
      status,
    };
  });

  const pending = (data?.pending ?? []).map((request) => ({
    id: request.id,
    name: request.name,
    detail: `${request.code} · ${request.students} students · ${request.status.toLowerCase()}`,
    time: timeAgo(request.createdAt),
    tone: "sun" as Tone,
  }));

  const activity = (data?.activity ?? []).map((item) => ({
    ...item,
    time: timeAgo(item.createdAt),
    icon: activityMeta[item.type].icon,
    tone: activityMeta[item.type].tone,
  }));

  function toggleRevenue() {
    setShowRevenue((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(
          REVENUE_VISIBLE_KEY,
          next ? "visible" : "hidden",
        );
      } catch {
        // The toggle still works for this session if storage is unavailable.
      }
      return next;
    });
  }

  const health = [
    { label: "API & gateway", value: "Operational", status: "ok" as const },
    { label: "PostgreSQL", value: "Connected", status: "ok" as const },
  ];

  return (
    <DashboardShell
      role="SUPERADMIN"
      roleLabel="Superadmin"
      nav={superadminNav}
      eyebrow="Superadmin dashboard"
      title="Platform overview"
      subtitle={`Monitor institution growth, subscriptions, and platform health of LerniaLMS. Signed in as ${
        user?.name ?? "superadmin"
      }.`}
      sidebarCard={
        <div className="rounded-xl border border-line bg-alt/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">Active subscriptions</p>
            <Badge tone={subscriptionPercent >= 50 ? "green" : "sun"}>
              {subscriptionPercent}%
            </Badge>
          </div>
          <p className="f mt-1.5 text-lg font-bold leading-none">
            {activeSchools} / {registeredSchools}
          </p>
          <Progress
            value={subscriptionPercent}
            tone={subscriptionPercent >= 50 ? "green" : "sun"}
            className="mt-2.5"
          />
          <p className="mt-1.5 text-[11px] text-mute">
            {registeredSchools - activeSchools} school
            {registeredSchools - activeSchools === 1 ? "" : "s"} without an
            active plan
          </p>
          <Link
            href="/sys-admin/plans"
            className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
          >
            View plans →
          </Link>
        </div>
      }
    >
      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
          {error}
        </p>
      ) : null}
      {!data && !error ? (
        <p className="text-sm text-mute">Loading platform data…</p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.label}
            stat={stat}
            action={
              stat.label === "Revenue this month" ? (
                <button
                  type="button"
                  onClick={toggleRevenue}
                  aria-label={showRevenue ? "Hide revenue" : "Show revenue"}
                  aria-pressed={!showRevenue}
                  title={showRevenue ? "Hide revenue" : "Show revenue"}
                  className="grid h-8 w-8 place-items-center rounded-full text-mute transition-colors hover:bg-alt hover:text-ink"
                >
                  <Icon
                    name={showRevenue ? "eyeOff" : "eye"}
                    className="h-4 w-4"
                  />
                </button>
              ) : undefined
            }
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="revenue"
          className="xl:col-span-2"
          title="Subscription revenue"
          description="Monthly recurring revenue · collected payments for the last six months"
          action={
            <Badge
              tone={
                thisMonth > lastMonth
                  ? "green"
                  : thisMonth === lastMonth
                    ? "neutral"
                    : "red"
              }
            >
              {revenueChange}
            </Badge>
          }
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="f text-3xl font-bold leading-none">{rupiah(mrr)}</p>
              <p className="mt-1.5 text-xs text-mute">
                Monthly recurring revenue (MRR)
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-mute">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />
              Collected payments
            </div>
          </div>
          <BarChart bars={bars} />
        </SectionCard>

        <SectionCard
          id="plans"
          title="Plan distribution"
          description={`${activeSchools} active school${activeSchools === 1 ? "" : "s"}`}
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              segments={planSegments}
              value={String(activeSchools)}
              label="Schools"
            />
            <div className="w-full">
              <Legend items={planDetail} />
              <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
                {activeSchools
                  ? "Distribution of active subscriptions across plans."
                  : "No active subscriptions yet."}
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="school"
          className="xl:col-span-2"
          title="Newest schools"
          description={`${schools.length} school${schools.length === 1 ? "" : "s"} shown`}
          action={
            <Link
              href="/sys-admin/schools"
              className="text-xs font-bold text-brand hover:underline"
            >
              All schools
            </Link>
          }
          bodyClassName="px-5 pb-5 pt-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="py-3 pr-3 font-bold">Schools</th>
                  <th className="py-3 pr-3 font-bold">Plans</th>
                  <th className="py-3 pr-3 font-bold">Students</th>
                  <th className="py-3 pr-3 font-bold">MRR</th>
                  <th className="py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {schools.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-mute">
                      No schools yet.
                    </td>
                  </tr>
                ) : null}
                {schools.map((school) => (
                  <tr key={school.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{school.name}</p>
                      <p className="text-[11px] text-mute">{school.city}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge tone={school.planTone}>{school.plan}</Badge>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold">{school.students}</p>
                      <p className="text-[11px] text-mute">
                        {school.teachers} teacher
                      </p>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{school.mrr}</td>
                    <td className="py-3">
                      <Badge tone={schoolStatusTone[school.status]}>
                        {school.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          id="pending"
          title="Needs action"
          description="Cross-school requests"
          action={
            <Link
              href="/sys-admin/custom-pricing"
              className="text-xs font-bold text-brand hover:underline"
            >
              All
            </Link>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {pending.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">
                No pending requests.
              </li>
            ) : null}
            {pending.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-alt/70"
              >
                <InitialsAvatar
                  name={item.name}
                  tone={item.tone}
                  className="h-10 w-10 text-xs"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{item.name}</p>
                  <p className="truncate text-[11px] text-mute">
                    {item.detail}
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-mute">
                    <Icon name="clock" className="h-3 w-3" />
                    {item.time}
                  </p>
                </div>
                <Link
                  href="/sys-admin/custom-pricing"
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                >
                  Review
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="activity"
          className="xl:col-span-2"
          title="Platform activity"
          description="Recent events across all schools"
          bodyClassName="p-5"
        >
          <ol className="relative space-y-5">
            {activity.length === 0 ? (
              <li className="text-sm text-mute">No recent activity.</li>
            ) : null}
            {activity.map((item, index) => (
              <li key={`${item.type}-${index}-${item.createdAt}`} className="relative flex gap-3">
                {index < activity.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-[19px] top-10 h-[calc(100%+4px)] w-px bg-line"
                  />
                ) : null}
                <span
                  className={cx(
                    "relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface",
                    item.tone === "brand"
                      ? "text-brand"
                      : item.tone === "sun"
                        ? "text-sun"
                        : item.tone === "green"
                          ? "text-emerald-500"
                          : item.tone === "red"
                            ? "text-red-500"
                            : "text-violet-500",
                  )}
                >
                  <Icon name={item.icon} className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-mute">
                    {item.detail}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute/80">
                    {item.time}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>

        <SectionCard
          id="health"
          title="Platform health"
          description="Current service status"
          action={
            <Badge tone={error ? "red" : "green"}>
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  error ? "bg-red-500" : "bg-emerald-500",
                )}
              />
              {error ? "Degraded" : "Normal"}
            </Badge>
          }
        >
          <ul className="divide-y divide-line">
            {health.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{item.label}</p>
                  <p className="text-[11px] text-mute">{item.value}</p>
                </div>
                <Badge tone="green">Normal</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
            {data
              ? "Last checked just now."
              : error
                ? "Health check request failed."
                : "Checking service status…"}
          </p>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
