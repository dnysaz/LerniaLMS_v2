"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { ReportDownloadModal } from "./ReportDownloadModal";
import type { ReportData } from "@/lib/reportExport";
import {
  OutlineAction,
  PrimaryAction,
  DashboardShell,
} from "@/components/dashboard/DashboardShell";
import {
  Badge,
  Donut,
  Legend,
  Progress,
  SectionCard,
  StatCard,
} from "@/components/dashboard/Primitives";
import { adminNav, type DashboardStat } from "@/data/dashboard";
import { AdminPlanSidebarCard } from "@/components/dashboard/AdminPlanSidebarCard";
import { useAuth } from "@/lib/auth";
import {
  analyticsApi,
  announcementsApi,
  classesApi,
  invoicesApi,
  schoolsApi,
  settingsApi,
  subscriptionsApi,
  usersApi,
} from "@/lib/api";

function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

export function AdminDashboard() {
  const t = useTranslations("admin.dashboardHome");
  const locale = useLocale();
  const { user, accessToken: token } = useAuth();
  const router = useRouter();
  const [report, setReport] = useState<ReportData | null>(null);
  const [settings, setSettings] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any | null>(null);
  const [studentCount, setStudentCount] = useState(0);
  const [teacherCount, setTeacherCount] = useState(0);
  const [adminCount, setAdminCount] = useState(0);
  const [overview, setOverview] = useState<any | null>(null);
  const [classList, setClassList] = useState<any[]>([]);
  const [recentAnnouncements, setRecentAnnouncements] = useState<any[]>([]);
  const [pendingInvoices, setPendingInvoices] = useState<any[]>([]);
  const [schoolSlug, setSchoolSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    schoolsApi
      .current(token)
      .then((res: any) => {
        if (!cancelled) setSchoolSlug(res?.slug ?? null);
      })
      .catch(() => {
        if (!cancelled) setSchoolSlug(null);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    settingsApi
      .list(token)
      .then((res: any) => {
        if (!cancelled) setSettings(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setSettings([]);
      });
    subscriptionsApi
      .current(token)
      .then((res: any) => {
        if (!cancelled) setSubscription(res ?? null);
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      });
    usersApi
      .list(token, { role: "STUDENT", limit: 1 })
      .then((res: any) => {
        if (!cancelled) setStudentCount(Number(res?.total ?? 0));
      })
      .catch(() => {
        if (!cancelled) setStudentCount(0);
      });
    usersApi
      .list(token, { role: "TEACHER", limit: 1 })
      .then((res: any) => {
        if (!cancelled) setTeacherCount(Number(res?.total ?? 0));
      })
      .catch(() => {
        if (!cancelled) setTeacherCount(0);
      });
    usersApi
      .list(token, { role: "ADMIN", limit: 1 })
      .then((res: any) => {
        if (!cancelled) setAdminCount(Number(res?.total ?? 0));
      })
      .catch(() => {
        if (!cancelled) setAdminCount(0);
      });
    analyticsApi
      .overview(token)
      .then((res: any) => {
        if (!cancelled) setOverview(res ?? null);
      })
      .catch(() => {
        if (!cancelled) setOverview(null);
      });
    classesApi
      .list(token, { limit: 100 })
      .then((res: any) => {
        if (!cancelled) {
          setClassList(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch(() => {
        if (!cancelled) setClassList([]);
      });
    invoicesApi
      .list(token)
      .then((res: any) => {
        if (!cancelled) {
          setPendingInvoices(
            (Array.isArray(res?.items) ? res.items : []).filter(
              (invoice: any) => invoice.status === "PENDING",
            ),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setPendingInvoices([]);
      });
    announcementsApi
      .list(token, { limit: 5 })
      .then((res: any) => {
        if (!cancelled) {
          setRecentAnnouncements(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch(() => {
        if (!cancelled) setRecentAnnouncements([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const settingsValue = (key: string): string => {
    const found = settings.find((s: any) => s.key === key);
    return found?.value ?? "";
  };

  const profileFields: { key: string; label: string; value: string }[] = [
    { key: "schoolName", label: t("fields.institutionName"), value: settingsValue("schoolName") },
    { key: "address", label: t("fields.address"), value: settingsValue("address") },
    { key: "city", label: t("fields.city"), value: settingsValue("city") },
    { key: "email", label: t("fields.email"), value: settingsValue("email") },
    { key: "phone", label: t("fields.phone"), value: settingsValue("phone") },
    { key: "bio", label: t("fields.bio"), value: settingsValue("bio") },
  ];
  const completedProfileFields = profileFields.filter(
    (f) => f.value.trim().length > 0,
  ).length;
  const profilePercent = Math.round(
    (completedProfileFields / profileFields.length) * 100,
  );
  const plan = subscription?.plan ?? null;
  const planName = plan?.name ?? t("plan.noPlan");
  const adminLimit = plan?.maxAdmins ?? 0;
  const planPrice = t("plan.perStudent", {
    price: rupiah(plan?.pricePerStudent ?? 0),
  });
  const studentLimit = plan?.maxStudents ?? 0;
  const teacherLimit = plan?.maxTeachers ?? 0;
  const studentPercent =
    studentLimit > 0
      ? Math.min(100, Math.round((studentCount / studentLimit) * 100))
      : 0;
  const teacherPercent =
    teacherLimit > 0
      ? Math.min(100, Math.round((teacherCount / teacherLimit) * 100))
      : 0;
  const isFreePlan = (plan?.pricePerStudent ?? 0) === 0 && !!plan;
  const renews = isFreePlan
    ? t("plan.noExpiry")
    : subscription?.renewsAt
      ? new Date(subscription.renewsAt).toLocaleDateString(locale === "en" ? "en-US" : "id-ID")
      : "—";
  const activeClasses = classList.filter((classroom) => classroom.isActive).length;
  const inactiveClasses = classList.length - activeClasses;
  const adminPercent =
    adminLimit > 0
      ? Math.min(100, Math.round((adminCount / adminLimit) * 100))
      : 0;
  const attendanceRate = Number(overview?.attendanceRate ?? 0);
  const attendanceRecords = Number(overview?.attendanceCount ?? 0);
  const activePercent =
    classList.length > 0
      ? Math.round((activeClasses / classList.length) * 100)
      : 0;
  const stats: {
    stat: DashboardStat;
    meter?: { value: number; label: string };
  }[] = [
    {
      stat: {
        label: t("stats.studentsActive"),
        value: String(studentCount),
        caption: studentLimit
          ? t("stats.limit", { count: studentLimit })
          : t("stats.noPlanLimit"),
        icon: "users",
        tone: "brand",
      },
      meter: {
        value: studentPercent,
        label: t("stats.ofQuota", { percent: studentPercent }),
      },
    },
    {
      stat: {
        label: t("stats.teachers"),
        value: String(teacherCount),
        caption: teacherLimit
          ? t("stats.limit", { count: teacherLimit })
          : t("stats.noPlanLimit"),
        icon: "cap",
        tone: "violet",
      },
      meter: {
        value: teacherPercent,
        label: t("stats.ofQuota", { percent: teacherPercent }),
      },
    },
    {
      stat: {
        label: t("stats.classesActive"),
        value: String(activeClasses),
        caption: t("stats.totalClasses", { count: classList.length }),
        icon: "school",
        tone: "sun",
      },
      ...(classList.length > 0
        ? {
            meter: {
              value: activePercent,
              label:
                inactiveClasses > 0
                  ? t("stats.inactiveClasses", { count: inactiveClasses })
                  : t("stats.totalClasses", { count: classList.length }),
            },
          }
        : {}),
    },
    {
      stat: {
        label: t("stats.attendanceRate"),
        value: attendanceRecords ? `${attendanceRate}%` : "—",
        caption: t("stats.records", { count: attendanceRecords }),
        icon: "ok",
        tone: "green",
      },
      ...(attendanceRecords > 0
        ? {
            meter: {
              value: attendanceRate,
              label: t("stats.absentPercent", {
                percent: Math.max(0, 100 - attendanceRate),
              }),
            },
          }
        : {}),
    },
    {
      stat: {
        label: t("stats.adminAccounts"),
        value: String(adminCount),
        caption: adminLimit
          ? t("stats.limit", { count: adminLimit })
          : t("stats.noPlanLimit"),
        icon: "shield",
        tone: "violet",
      },
      meter: {
        value: adminPercent,
        label: t("stats.ofQuota", { percent: adminPercent }),
      },
    },
  ];
  const attendanceSegments =
    attendanceRecords > 0
      ? [
          { label: t("attendance.present"), value: attendanceRate, tone: "green" as const },
          {
            label: t("attendance.notPresent"),
            value: Math.max(0, 100 - attendanceRate),
            tone: "sun" as const,
          },
        ]
      : [];

  return (
    <DashboardShell
      role="ADMIN"
      roleLabel={t("roleLabel")}
      nav={adminNav}
      eyebrow={t("eyebrow")}
      title={t("title")}
      subtitle={t("subtitle", {
        school: user?.schoolName ?? t("subtitleFallback"),
      })}
      actions={
        <>
          <OutlineAction
            icon="download"
            onClick={() =>
              setReport({
                title: t("report.title"),
                filename: t("report.filename"),
                columns: [t("report.columns.metric"), t("report.columns.value")],
                rows: [],
                summaryLines: [
                  [t("report.plan"), planName],
                  [t("report.students"), `${studentCount} / ${studentLimit || "—"}`],
                  [t("report.teachers"), `${teacherCount} / ${teacherLimit || "—"}`],
                  [t("report.classes"), String(classList.length)],
                  [
                    t("report.attendanceRate"),
                    attendanceRecords ? `${attendanceRate}%` : "—",
                  ],
                ],
              })
            }
          >
            {t("downloadReport")}
          </OutlineAction>
        </>
      }
      sidebarCard={<AdminPlanSidebarCard />}
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map(({ stat, meter }) => (
          <StatCard key={stat.label} stat={stat} meter={meter} />
        ))}
      </div>

      {schoolSlug || profilePercent < 100 ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {schoolSlug ? (
            <SectionCard
              className={profilePercent < 100 ? undefined : "xl:col-span-2"}
              title={t("portal.title")}
              description={t("portal.description")}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-line bg-alt px-4 py-2 text-sm font-semibold">
                  <Icon name="globe" className="h-4 w-4 text-brand" />
                  {schoolSlug}.lernialms.com
                </span>
                <PrimaryAction icon="sliders" onClick={() => router.push("/app/school-site")}>
                  {t("portal.customize")}
                </PrimaryAction>
              </div>
            </SectionCard>
          ) : null}

          {profilePercent < 100 ? (
            <SectionCard
              className={schoolSlug ? undefined : "xl:col-span-2"}
              title={t("profile.title")}
              description={t("profile.description")}
            >
              <Progress value={profilePercent} label={t("profile.progressLabel")} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-mute">
                  {t("profile.completed", {
                    done: completedProfileFields,
                    total: profileFields.length,
                  })}
                </p>
                <PrimaryAction icon="plus" onClick={() => router.push("/app/profile")}>
                  {t("profile.complete")}
                </PrimaryAction>
              </div>
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="registration"
          className="xl:col-span-2"
          title={t("snapshot.title")}
          description={t("snapshot.description")}
          action={
            <Badge tone="green">
              {t("snapshot.activeClasses", { count: activeClasses })}
            </Badge>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: t("snapshot.students"), value: studentCount },
              { label: t("snapshot.teachers"), value: teacherCount },
              { label: t("snapshot.classes"), value: classList.length },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line p-4">
                <p className="text-xs font-semibold text-mute">{item.label}</p>
                <p className="f mt-1 text-2xl font-bold">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-mute">{t("snapshot.note")}</p>
        </SectionCard>

        <SectionCard
          id="attendance"
          title={t("attendance.title")}
          description={t("attendance.description")}
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              segments={attendanceSegments}
              value={attendanceRecords ? `${attendanceRate}%` : "—"}
              label={t("attendance.present")}
            />
            <div className="w-full">
              <Legend
                items={attendanceSegments.map((segment) => ({
                  label: segment.label,
                  value: `${segment.value}%`,
                  tone: segment.tone,
                }))}
              />
              <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
                {attendanceRecords
                  ? t("attendance.recordsNote", { count: attendanceRecords })
                  : t("attendance.noRecords")}
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="invoices"
          className="xl:col-span-2"
          title={t("invoices.title")}
          description={t("invoices.description")}
          action={
            <a
              href="/app/payments"
              className="text-xs font-bold text-brand hover:underline"
            >
              {t("invoices.viewAll")}
            </a>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {pendingInvoices.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">
                {t("invoices.none")}
              </li>
            ) : null}
            {pendingInvoices.slice(0, 5).map((invoice) => (
              <li
                key={invoice.id}
                className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-alt/70"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sun/20 text-[11px] font-extrabold text-brand">
                  INV
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {rupiah(Number(invoice.amount ?? 0))}
                  </p>
                  <p className="truncate text-xs text-mute">
                    {t("invoices.number", {
                      id: String(invoice.id).slice(0, 8),
                    })}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <span className="inline-flex items-center gap-1 text-[11px] text-mute">
                    <Icon name="clock" className="h-3 w-3" />
                    {new Date(invoice.issuedAt).toLocaleDateString()}
                  </span>
                </div>
                <button type="button"
                  onClick={() => router.push("/app/payments")}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                >
                  {t("invoices.review")}
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <section
          id="plans"
          className="panel flex min-w-0 flex-col overflow-hidden"
        >
          <div className="relative overflow-hidden bg-brand p-5 text-onb">
            <span
              aria-hidden="true"
              className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-white/10"
            />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide">
                  {t("plan.label", { name: planName })}
                </span>
                <p className="f mt-3 text-2xl font-bold leading-none">
                  {plan ? rupiah(plan.pricePerStudent) : "Rp0"}
                </p>
                <p className="mt-1.5 text-xs opacity-80">
                  {planPrice}
                </p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15">
                <Icon name="shield" className="h-5 w-5" />
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-mute">{t("plan.studentQuota")}</span>
                <span className="font-bold">
                  {studentCount} / {studentLimit || "∞"}
                </span>
              </div>
              <Progress value={studentPercent} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-mute">{t("plan.teacherQuota")}</span>
                <span className="font-bold">
                  {teacherCount} / {teacherLimit || "∞"}
                </span>
              </div>
              <Progress value={teacherPercent} tone="violet" />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-mute">{t("plan.adminQuota")}</span>
                <span className="font-bold">
                  {adminCount} / {adminLimit || "∞"}
                </span>
              </div>
              <Progress value={adminLimit > 0 ? Math.min(100, Math.round((adminCount / adminLimit) * 100)) : 0} tone="sun" />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-alt px-3 py-2.5 text-xs">
              <span className="text-mute">{isFreePlan ? t("plan.activeUntil") : t("plan.nextRenewal")}</span>
              <span className="font-bold">{renews}</span>
            </div>

            <button type="button"
              onClick={() => (window.location.href = "/app/plans")}
              className="btn btn-o w-full py-2.5 text-sm"
            >
              {t("plan.manage")} <Icon name="arrow" className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="classes"
          className="xl:col-span-2"
          title={t("classes.title")}
          description={t("classes.description")}
          action={
            <a
              href="#classes"
              className="text-xs font-bold text-brand hover:underline"
            >
              {t("classes.all")}
            </a>
          }
          bodyClassName="px-5 pb-5 pt-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="py-3 pr-3 font-bold">{t("classes.className")}</th>
                  <th className="py-3 pr-3 font-bold">{t("classes.teachers")}</th>
                  <th className="py-3 pr-3 font-bold">{t("classes.students")}</th>
                  <th className="w-32 py-3 font-bold">{t("classes.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {classList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-mute">
                      {t("classes.none")}
                    </td>
                  </tr>
                ) : null}
                {classList.slice(0, 8).map((classroom) => (
                  <tr key={classroom.id}>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-xs font-extrabold text-brand">
                          {String(classroom.code ?? classroom.name).slice(0, 3)}
                        </span>
                        <span className="font-semibold">
                          {classroom.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-mute">
                      {classroom.homeroomTeacherName ?? t("classes.notAssigned")}
                    </td>
                    <td className="py-3 pr-3 text-mute">
                      {classroom.studentCount ?? 0}
                    </td>
                    <td className="py-3">
                      <Badge tone={classroom.isActive ? "green" : "neutral"}>
                        {classroom.isActive
                          ? t("classes.active")
                          : t("classes.inactive")}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          id="activity"
          title={t("activity.title")}
          description={t("activity.description")}
          bodyClassName="p-5"
        >
          <ol className="relative space-y-5">
            {recentAnnouncements.length === 0 ? (
              <li className="text-sm text-mute">{t("activity.none")}</li>
            ) : null}
            {recentAnnouncements.map((item, index) => (
              <li key={item.id} className="relative flex gap-3">
                {index < recentAnnouncements.length - 1 ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-[19px] top-10 h-[calc(100%+4px)] w-px bg-line"
                  />
                ) : null}
                <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-brand">
                  <Icon name="mega" className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-mute">
                    {item.authorName ?? t("activity.schoolFallback")} ·{" "}
                    {item.audience === "CLASS"
                      ? t("activity.class")
                      : t("activity.school")}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute/80">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
