"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StatCard } from "@/components/dashboard/Primitives";
import { teacherNav } from "@/data/dashboard";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { classesApi, submissionsApi } from "@/lib/api";

export function TeacherDashboard() {
  const t = useTranslations("teacher");
  const { user, accessToken: token } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      classesApi.list(token, { limit: 100 }),
      submissionsApi.list(token),
    ])
      .then(([classRes, submissionRes]: any[]) => {
        if (cancelled) return;
        setClasses(Array.isArray(classRes?.items) ? classRes.items : []);
        setSubmissions(
          Array.isArray(submissionRes?.items) ? submissionRes.items : [],
        );
      })
      .catch(() => {
        if (!cancelled) setError(t("analytics.loadError"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const teacherName = user?.name ?? t("dashboardHome.teacherFallback");
  const totalStudents = classes.reduce(
    (sum, classroom) => sum + Number(classroom.studentCount ?? 0),
    0,
  );
  const pending = submissions.filter((submission) => submission.score == null);
  const graded = submissions
    .filter((submission) => submission.score != null)
    .map((submission) => Number(submission.score));
  const averageGrade = graded.length
    ? graded.reduce((sum, score) => sum + score, 0) / graded.length
    : null;
  const initials = teacherName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <DashboardShell
      role="TEACHER"
      roleLabel={t("roleLabel")}
      nav={teacherNav}
      headerless
      title={t("dashboardHome.welcomeBack", { name: teacherName })}
      subtitle={t("dashboardHome.heroSubtitle")}
    >
      <section className="flex flex-col items-center gap-6 pb-2 sm:flex-row sm:items-end sm:gap-10">
        <div className="flex w-56 shrink-0 justify-center sm:w-64 lg:w-72">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={t("dashboardHome.photoAlt", { name: teacherName })}
              className="h-56 w-56 object-cover object-top [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] sm:h-64 sm:w-64 lg:h-72 lg:w-72"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-56 w-56 place-items-center text-7xl font-extrabold text-brand/80 [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] sm:h-64 sm:w-64 lg:h-72 lg:w-72"
            >
              {initials || "G"}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
            {t("eyebrow")}
          </p>
          <h1 className="f mt-1 text-2xl font-bold sm:text-3xl">
            {t("dashboardHome.welcomeBack", { name: teacherName })}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-mute">
            {t("dashboardHome.heroSubtitle")}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand">
              <Icon name="school" className="h-3.5 w-3.5" />
              {t("dashboardHome.heroClasses", { count: classes.length })}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-alt px-3 py-1.5 text-xs font-bold text-mute">
              <Icon name="users" className="h-3.5 w-3.5" />
              {t("dashboardHome.heroStudents", { count: totalStudents })}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Link
              href="/teacher/classes"
              className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="school" className="h-4 w-4" />
              {t("classes.title")}
            </Link>
            <Link
              href="/teacher/schedule"
              className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="calendar" className="h-4 w-4" />
              {t("schedule.title")}
            </Link>
            <Link
              href="/teacher/announcements"
              className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="mega" className="h-4 w-4" />
              {t("announcements.title")}
            </Link>
          </div>
        </div>
      </section>

      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
          {error}
        </p>
      ) : null}
      {loading ? <PageLoadingSkeleton cards={1} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("dashboard.classesTaught"),
            value: String(classes.length),
            caption: t("dashboardHome.acrossClasses"),
            icon: "school",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboard.students"),
            value: String(totalStudents),
            caption: t("dashboardHome.acrossClasses"),
            icon: "users",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("grading.pendingGrading"),
            value: String(pending.length),
            caption: t("dashboardHome.submissions"),
            icon: "inbox",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboard.averageGrade"),
            value: averageGrade == null ? "—" : averageGrade.toFixed(1),
            caption: t("dashboardHome.gradedCount", { count: graded.length }),
            icon: "chart",
            tone: "green",
          }}
        />
      </div>
    </DashboardShell>
  );
}
