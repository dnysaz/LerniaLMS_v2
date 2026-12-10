"use client";

import { useTranslations } from "next-intl";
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
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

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

function timeAgo(t: (key: string, values?: Record<string, string | number>) => string, value: string): string {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return "—";

  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return t("justNow");
  if (seconds < 3600) return t("minutesAgo", { count: Math.floor(seconds / 60) });
  if (seconds < 86_400) return t("hoursAgo", { count: Math.floor(seconds / 3600) });
  if (seconds < 604_800) return t("daysAgo", { count: Math.floor(seconds / 86_400) });
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function changeLabel(
  t: (key: string, values?: Record<string, string | number>) => string,
  current: number,
  previous: number,
): string {
  if (previous === 0) {
    return current > 0 ? t("newThisMonth") : t("noRevenueYet");
  }
  const change = Math.round(((current - previous) / previous) * 100);
  return t("vsLastMonth", { change: `${change >= 0 ? "+" : ""}${change}` });
}

export function SuperadminDashboard() {
  const t = useTranslations("dashboard.superadminDashboard");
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
      setError(t("yourSessionIsNotAvailablePlease"));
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
          setError(err?.message ?? t("failedToLoadPlatformAnalytics"));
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
  const revenueChange = changeLabel(t, thisMonth, lastMonth);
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
      value: t("schoolCount", { count: plan.schoolCount }),
      tone: planTones[index % planTones.length] ?? "brand",
    })) ?? [];
  const revenueHidden = revenuePreferenceReady && !showRevenue;
  const revenueValue = revenueHidden ? "Rp.**.***.***" : rupiah(thisMonth);
  const revenueCaption = revenueHidden
    ? t("mrrHidden")
    : `MRR ${rupiah(mrr)}`;
  const activeSchools = totals?.activeSubscriptions ?? 0;
  const registeredSchools = totals?.schools ?? 0;
  const subscriptionPercent = registeredSchools
    ? Math.round((activeSchools / registeredSchools) * 100)
    : 0;
  const stats: DashboardStat[] = [
    {
      label: t("schoolsActive"),
      value: String(activeSchools),
      caption: t("registeredCount", { count: registeredSchools }),
      icon: "school",
      tone: "brand",
      trend: {
        value: t("subscribedPercent", { percent: subscriptionPercent }),
        direction: "flat",
      },
    },
    {
      label: t("registeredStudents"),
      value: (totals?.students ?? 0).toLocaleString("id-ID"),
      caption: t("acrossAllSchools"),
      icon: "users",
      tone: "violet",
      trend: {
        value: t("schoolCount", { count: registeredSchools }),
        direction: "flat",
      },
    },
    {
      label: t("teachers"),
      value: (totals?.teachers ?? 0).toLocaleString("id-ID"),
      caption: t("acrossAllSchools"),
      icon: "cap",
      tone: "sun",
      trend: { value: t("activeAccounts"), direction: "flat" },
    },
    {
      label: t("revenueThisMonth"),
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
    detail: t("pendingRequestDetail", {
      code: request.code,
      students: request.students,
      status: request.status.toLowerCase(),
    }),
    time: timeAgo(t, request.createdAt),
    tone: "sun" as Tone,
  }));

  const activity = (data?.activity ?? []).map((item) => ({
    ...item,
    time: timeAgo(t, item.createdAt),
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
    { label: t("apiGateway"), value: t("operational"), status: "ok" as const },
    { label: "PostgreSQL", value: t("connected"), status: "ok" as const },
  ];

  return (
    <DashboardShell
      role="SUPERADMIN"
      roleLabel={t("roleLabel")}
      nav={superadminNav}
      eyebrow={t("eyebrow")}
      title={t("platformOverview")}
      subtitle={t("subtitle", { name: user?.name ?? t("superadmin") })}
      sidebarCard={
        <div className="rounded-xl border border-line bg-alt/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">{t("activeSubscriptions")}</p>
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
            {t("schoolsWithoutPlan", {
              count: registeredSchools - activeSchools,
            })}
          </p>
          <Link
            href="/sys-admin/plans"
            className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
          >{t("viewPlans")}</Link>
        </div>
      }
    >
      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
          {error}
        </p>
      ) : null}
      {!data && !error ? (
        <div className="text-sm text-mute" aria-busy="true"><div className="space-y-2"><div className="h-4 w-48 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-3 w-72 max-w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.label}
            stat={stat}
            action={
              stat.label === t("revenueThisMonth") ? (
                <button
                  type="button"
                  onClick={toggleRevenue}
                  aria-label={showRevenue ? t("hideRevenue") : t("showRevenue")}
                  aria-pressed={!showRevenue}
                  title={showRevenue ? t("hideRevenue") : t("showRevenue")}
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
          title={t("subscriptionRevenue")}
          description={t("monthlyRecurringRevenueCollectedPaymentsFor")}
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
              <p className="mt-1.5 text-xs text-mute">{t("monthlyRecurringRevenueMrr")}</p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-mute">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" />{t("collectedPayments")}</div>
          </div>
          <BarChart bars={bars} />
        </SectionCard>

        <SectionCard
          id="plans"
          title={t("planDistribution")}
          description={`${activeSchools} active school${activeSchools === 1 ? "" : "s"}`}
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              segments={planSegments}
              value={String(activeSchools)}
              label={t("schools")}
            />
            <div className="w-full">
              <Legend items={planDetail} />
              <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
                {activeSchools
                  ? t("distributionOfActiveSubscriptionsAcrossPlans")
                  : t("noActiveSubscriptionsYet")}
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id={"school"}
          className="xl:col-span-2"
          title={t("newestSchools")}
          description={`${schools.length} school${schools.length === 1 ? "" : "s"} shown`}
          action={
            <Link
              href="/sys-admin/schools"
              className="text-xs font-bold text-brand hover:underline"
            >{t("allSchools")}</Link>
          }
          bodyClassName="px-5 pb-5 pt-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="py-3 pr-3 font-bold">{t("schools")}</th>
                  <th className="py-3 pr-3 font-bold">{t("plans")}</th>
                  <th className="py-3 pr-3 font-bold">{t("students")}</th>
                  <th className="py-3 pr-3 font-bold">{t("mrr")}</th>
                  <th className="py-3 font-bold">{t("status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {schools.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-mute">{t("noSchoolsYet")}</td>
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
                        {t(`schoolStatus${school.status}`)}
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
          title={t("needsAction")}
          description={t("crossSchoolRequests")}
          action={
            <Link
              href="/sys-admin/custom-pricing"
              className="text-xs font-bold text-brand hover:underline"
            >{t("all")}</Link>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {pending.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">{t("noPendingRequests")}</li>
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
                >{t("review")}</Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="activity"
          className="xl:col-span-2"
          title={t("platformActivity")}
          description={t("recentEventsAcrossAllSchools")}
          bodyClassName="p-5"
        >
          <ol className="relative space-y-5">
            {activity.length === 0 ? (
              <li className="text-sm text-mute">{t("noRecentActivity")}</li>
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
          title={t("platformHealth")}
          description={t("currentServiceStatus")}
          action={
            <Badge tone={error ? "red" : "green"}>
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  error ? "bg-red-500" : "bg-emerald-500",
                )}
              />
              {error ? "Degraded" : t("normal")}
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
                <Badge tone="green">{t("normal")}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
            {data
              ? t("lastCheckedJustNow")
              : error
                ? t("healthCheckRequestFailed")
                : t("checkingServiceStatus")}
          </p>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
