"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { adminNav } from "@/data/dashboard";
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
  const { user, accessToken: token } = useAuth();
  const router = useRouter();
  const [report, setReport] = useState<ReportData | null>(null);
  const [settings, setSettings] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any | null>(null);
  const [studentCount, setStudentCount] = useState(0);
  const [teacherCount, setTeacherCount] = useState(0);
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
    { key: "schoolName", label: "Institution name", value: settingsValue("schoolName") },
    { key: "address", label: "Address", value: settingsValue("address") },
    { key: "city", label: "City", value: settingsValue("city") },
    { key: "email", label: "Email", value: settingsValue("email") },
    { key: "phone", label: "Phone", value: settingsValue("phone") },
    { key: "bio", label: "Bio / Description", value: settingsValue("bio") },
  ];
  const completedProfileFields = profileFields.filter(
    (f) => f.value.trim().length > 0,
  ).length;
  const profilePercent = Math.round(
    (completedProfileFields / profileFields.length) * 100,
  );
  const plan = subscription?.plan ?? null;
  const planName = plan?.name ?? "No active plan";
  const planPrice = plan
    ? `${rupiah(plan.pricePerStudent)} / student / month`
    : "Rp0 / student / month";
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
  const renews = subscription?.renewsAt
    ? new Date(subscription.renewsAt).toLocaleDateString()
    : "—";
  const activeClasses = classList.filter((classroom) => classroom.isActive).length;
  const attendanceRate = Number(overview?.attendanceRate ?? 0);
  const attendanceRecords = Number(overview?.attendanceCount ?? 0);
  const stats = [
    {
      label: "Students active",
      value: String(studentCount),
      caption: studentLimit ? `limit ${studentLimit}` : "no plan limit",
      icon: "users" as const,
      tone: "brand" as const,
      trend: { value: `${studentPercent}% of quota`, direction: "flat" as const },
    },
    {
      label: "Teachers",
      value: String(teacherCount),
      caption: teacherLimit ? `limit ${teacherLimit}` : "no plan limit",
      icon: "cap" as const,
      tone: "violet" as const,
      trend: { value: `${teacherPercent}% of quota`, direction: "flat" as const },
    },
    {
      label: "Classes active",
      value: String(activeClasses),
      caption: `${classList.length} total classes`,
      icon: "school" as const,
      tone: "sun" as const,
      trend: { value: "Current school data", direction: "flat" as const },
    },
    {
      label: "Attendance rate",
      value: attendanceRecords ? `${attendanceRate}%` : "—",
      caption: `${attendanceRecords} records`,
      icon: "ok" as const,
      tone: "green" as const,
      trend: { value: "All recorded attendance", direction: "flat" as const },
    },
  ];
  const attendanceSegments =
    attendanceRecords > 0
      ? [
          { label: "Present", value: attendanceRate, tone: "green" as const },
          {
            label: "Not present",
            value: Math.max(0, 100 - attendanceRate),
            tone: "sun" as const,
          },
        ]
      : [];

  return (
    <DashboardShell
      role="ADMIN"
      roleLabel="School admin"
      nav={adminNav}
      eyebrow="Admin dashboard"
      title="School overview"
      subtitle={`Monitor student growth, attendance, and academic activity ${
        user?.schoolName ?? "your institution"
      } in one view.`}
      actions={
        <>
          <OutlineAction
            icon="download"
            onClick={() =>
              setReport({
                title: "School Report",
                filename: "school-report",
                columns: ["Metric", "Value"],
                rows: [],
                summaryLines: [
                  ["Plan", planName],
                  ["Students", `${studentCount} / ${studentLimit || "—"}`],
                  ["Teachers", `${teacherCount} / ${teacherLimit || "—"}`],
                  ["Classes", String(classList.length)],
                  ["Attendance rate", attendanceRecords ? `${attendanceRate}%` : "—"],
                ],
              })
            }
          >
            Download report
          </OutlineAction>
        </>
      }
      sidebarCard={<AdminPlanSidebarCard />}
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />

      {schoolSlug ? (
        <SectionCard
          title="School portal"
          description="Your teachers and students sign in from this subdomain."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-alt px-4 py-2 text-sm font-semibold">
              <Icon name="globe" className="h-4 w-4 text-brand" />
              {schoolSlug}.lernialms.com
            </span>
            <PrimaryAction icon="sliders" onClick={() => router.push("/app/school-site")}>
              Customize portal
            </PrimaryAction>
          </div>
        </SectionCard>
      ) : null}

      {profilePercent < 100 ? (
        <SectionCard
          title="Institution profile"
          description="Your institution profile is not fully completed yet."
        >
          <Progress value={profilePercent} label="Profile completeness" />
          <p className="mt-3 text-sm text-mute">
            {completedProfileFields} of {profileFields.length} institution details completed.
          </p>
          <div className="mt-4">
            <PrimaryAction icon="plus" onClick={() => router.push("/app/profile")}>
              Complete institution profile
            </PrimaryAction>
          </div>
        </SectionCard>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} stat={stat} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="registration"
          className="xl:col-span-2"
          title="School snapshot"
          description="Current students, teachers, and classes"
          action={<Badge tone="green">{activeClasses} active classes</Badge>}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Students", value: studentCount },
              { label: "Teachers", value: teacherCount },
              { label: "Classes", value: classList.length },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line p-4">
                <p className="text-xs font-semibold text-mute">{item.label}</p>
                <p className="f mt-1 text-2xl font-bold">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-mute">
            Monthly registration history is not stored yet, so this snapshot
            shows current totals instead of a trend chart.
          </p>
        </SectionCard>

        <SectionCard
          id="attendance"
          title="Attendance today"
          description="All classes"
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              segments={attendanceSegments}
              value={attendanceRecords ? `${attendanceRate}%` : "—"}
              label="Present"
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
                  ? `${attendanceRecords} attendance records across your school.`
                  : "No attendance records yet."}
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="invoices"
          className="xl:col-span-2"
          title="Pending invoices"
          description="Invoices awaiting payment"
          action={
            <a
              href="/app/payments"
              className="text-xs font-bold text-brand hover:underline"
            >
              View all
            </a>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {pendingInvoices.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">
                No pending invoices.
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
                    Invoice #{String(invoice.id).slice(0, 8)}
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
                  Review
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>

        <section
          id="plans"
          className="panel min-w-0 overflow-hidden rounded-2xl  shadow"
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
                  Plan: {planName}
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
                <span className="text-mute">Quota student</span>
                <span className="font-bold">
                  {studentCount} / {studentLimit || "∞"}
                </span>
              </div>
              <Progress value={studentPercent} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-mute">Quota teacher</span>
                <span className="font-bold">
                  {teacherCount} / {teacherLimit || "∞"}
                </span>
              </div>
              <Progress value={teacherPercent} tone="violet" />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-alt px-3 py-2.5 text-xs">
              <span className="text-mute">Next renewal</span>
              <span className="font-bold">{renews}</span>
            </div>

            <button type="button"
              onClick={() => (window.location.href = "/app/plans")}
              className="btn btn-o w-full py-2.5 text-sm"
            >
              Manage plan <Icon name="arrow" className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="classes"
          className="xl:col-span-2"
          title="Classes and teachers"
          description="Current class roster and homeroom teacher"
          action={
            <a
              href="#classes"
              className="text-xs font-bold text-brand hover:underline"
            >
              All classes
            </a>
          }
          bodyClassName="px-5 pb-5 pt-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="py-3 pr-3 font-bold">Classes</th>
                  <th className="py-3 pr-3 font-bold">Teachers</th>
                  <th className="py-3 pr-3 font-bold">Students</th>
                  <th className="w-32 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {classList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-mute">
                      No classes yet.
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
                      {classroom.homeroomTeacherName ?? "Not assigned"}
                    </td>
                    <td className="py-3 pr-3 text-mute">
                      {classroom.studentCount ?? 0}
                    </td>
                    <td className="py-3">
                      <Badge tone={classroom.isActive ? "green" : "neutral"}>
                        {classroom.isActive ? "Active" : "Inactive"}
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
          title="Recent activity"
          description="Today in your institution"
          bodyClassName="p-5"
        >
          <ol className="relative space-y-5">
            {recentAnnouncements.length === 0 ? (
              <li className="text-sm text-mute">No recent announcements.</li>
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
                    {item.authorName ?? "School"} ·{" "}
                    {item.audience === "CLASS" ? "Class" : "School"}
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
