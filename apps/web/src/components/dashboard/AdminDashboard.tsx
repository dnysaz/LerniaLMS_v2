"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { ReportDownloadModal } from "./ReportDownloadModal";
import type { ReportData } from "@/lib/reportExport";
import {
  OutlineAction,
  PrimaryAction,
  DashboardShell,
} from "@/components/dashboard/DashboardShell";
import {
  Progress,
  SectionCard,
  StatCard,
} from "@/components/dashboard/Primitives";
import { adminNav, type DashboardStat } from "@/data/dashboard";
import { AdminPlanSidebarCard } from "@/components/dashboard/AdminPlanSidebarCard";
import { useAuth } from "@/lib/auth";
import {
  attendanceApi,
  classesApi,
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
    const now = new Date();
    const monthFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthTo = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    attendanceApi
      .recap(token, { from: monthFrom, to: monthTo })
      .then((res) => {
        if (!cancelled) {
          setOverview({
            attendanceCount: res?.summary?.recorded ?? 0,
            attendanceRate: res?.summary?.rate ?? 0,
          });
        }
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

    </DashboardShell>
  );
}
