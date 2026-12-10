"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  Badge,
  Donut,
  IconBubble,
  InitialsAvatar,
  Legend,
  SectionCard,
  StatCard,
} from "@/components/dashboard/Primitives";
import { teacherNav, type Tone } from "@/data/dashboard";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import {
  announcementsApi,
  attendanceApi,
  classesApi,
  coursesApi,
  submissionsApi,
} from "@/lib/api";

const WEEKDAY_KEYS = [
  "",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

function todayNumber(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

export function TeacherDashboard() {
  const t = useTranslations("teacher");
  const { user, accessToken: token } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      classesApi.list(token, { limit: 100 }),
      coursesApi.list(token, { limit: 100 }),
      submissionsApi.list(token),
      attendanceApi.list(token, { limit: 200 }),
      announcementsApi.list(token, { limit: 5 }),
    ])
      .then(([classRes, courseRes, submissionRes, attendanceRes, announcementRes]: any[]) => {
        if (cancelled) return;
        setClasses(Array.isArray(classRes?.items) ? classRes.items : []);
        setCourses(Array.isArray(courseRes?.items) ? courseRes.items : []);
        setSubmissions(
          Array.isArray(submissionRes?.items) ? submissionRes.items : [],
        );
        setAttendance(
          Array.isArray(attendanceRes?.items) ? attendanceRes.items : [],
        );
        setAnnouncements(
          Array.isArray(announcementRes?.items) ? announcementRes.items : [],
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

  const today = todayNumber();
  const todayLabel = t(`weekdays.${WEEKDAY_KEYS[today]}`);
  const todayClasses = classes.filter((classroom) =>
    (classroom.scheduleDays ?? []).includes(today),
  );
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

  const present = attendance.filter((item) => item.status === "PRESENT").length;
  const late = attendance.filter((item) => item.status === "LATE").length;
  const absent = attendance.filter((item) => item.status === "ABSENT").length;
  const excused = attendance.filter((item) => item.status === "EXCUSED").length;
  const attendanceTotal = present + late + absent + excused;
  const attendanceSegments: { label: string; value: number; tone: Tone }[] =
    attendanceTotal === 0
      ? []
      : [
          {
            label: t("dashboardHome.present"),
            value: Math.round((present / attendanceTotal) * 100),
            tone: "green" as const,
          },
          {
            label: t("dashboardHome.late"),
            value: Math.round((late / attendanceTotal) * 100),
            tone: "sun" as const,
          },
          {
            label: t("dashboardHome.absent"),
            value: Math.round((absent / attendanceTotal) * 100),
            tone: "red" as const,
          },
          {
            label: t("dashboardHome.excused"),
            value: Math.round((excused / attendanceTotal) * 100),
            tone: "violet" as const,
          },
        ].filter((segment) => segment.value > 0);

  const latestAnnouncement = announcements[0] ?? null;
  const nextClass = todayClasses[0] ?? null;

  return (
    <DashboardShell
      role="TEACHER"
      roleLabel={t("dashboard.welcome")}
      nav={teacherNav}
      eyebrow={t("dashboard.welcome")}
      title={t("dashboardHome.welcomeBack", {
        name: user?.name ?? t("dashboardHome.teacherFallback"),
      })}
      subtitle={t("dashboard.subtitle")}
      actions={
        <>
          <Link href="/teacher/schedule" className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm">
            <Icon name="calendar" className="h-4 w-4" />
            {t("dashboardHome.viewSchedule")}
          </Link>
          <Link href="/teacher/courses" className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm">
            <Icon name="plus" className="h-4 w-4" />
            {t("dashboardHome.createCourse")}
          </Link>
        </>
      }
      sidebarCard={
        <div className="rounded-xl border border-line bg-alt/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">{t("dashboardHome.nextClass")}</p>
            <Badge tone="brand">{nextClass ? todayLabel : "—"}</Badge>
          </div>
          <p className="mt-2 text-sm font-bold">
            {nextClass ? nextClass.name : t("dashboard.noClassToday")}
          </p>
          <p className="text-[11px] text-mute">
            {nextClass
              ? t("dashboardHome.nextClassMeta", {
                  code: nextClass.code,
                  count: nextClass.studentCount,
                })
              : t("dashboard.noClassHint")}
          </p>
          <Link
            href="/teacher/schedule"
            className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
          >
            {t("dashboardHome.viewScheduleArrow")}
          </Link>
        </div>
      }
    >
      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
          {error}
        </p>
      ) : null}
      {loading ? <PageLoadingSkeleton /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("dashboard.classesTaught"),
            value: String(classes.length),
            caption: t("dashboardHome.scheduledToday", {
              count: todayClasses.length,
            }),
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

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="schedule"
          className="xl:col-span-2"
          title={t("dashboard.scheduledToday")}
          description={t("dashboardHome.classesOnDay", {
            count: todayClasses.length,
            day: todayLabel,
          })}
          action={
            <Link href="/teacher/schedule" className="text-xs font-bold text-brand hover:underline">
              {t("dashboardHome.fullSchedule")}
            </Link>
          }
        >
          {todayClasses.length === 0 ? (
            <p className="py-8 text-center text-sm text-mute">
              {t("dashboardHome.noClassesToday")}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {todayClasses.map((classroom) => (
                <li key={classroom.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                    <Icon name="school" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{classroom.name}</p>
                    <p className="text-[11px] text-mute">
                      {t("dashboardHome.classMeta", {
                        code: classroom.code,
                        count: classroom.studentCount,
                      })}
                      {classroom.homeroomTeacherId === user?.id
                        ? t("dashboardHome.homeroom")
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/teacher/classes/${classroom.id}`}
                    className="rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                  >
                    {t("dashboardHome.openClass")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title={t("dashboard.attendance")}
          description={t("dashboard.attendanceRecords", {
            count: attendanceTotal,
          })}
        >
          <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              segments={attendanceSegments}
              value={attendanceTotal ? `${Math.round((present / attendanceTotal) * 100)}%` : "—"}
              label={t("dashboardHome.present")}
            />
            <div className="w-full">
              <Legend
                items={attendanceSegments.map((segment) => ({
                  label: segment.label,
                  value: `${segment.value}%`,
                  tone: segment.tone,
                }))}
              />
              <Link
                href="/teacher/attendance"
                className="btn btn-o mt-4 w-full py-2.5 text-sm"
              >
                {t("dashboard.recordAttendance")}{" "}
                <Icon name="check" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          id="grading"
          className="xl:col-span-2"
          title={t("dashboardHome.pendingGradingTitle")}
          description={t("dashboardHome.pendingMeta", {
            count: pending.length,
          })}
          action={
            <Link href="/teacher/grading" className="text-xs font-bold text-brand hover:underline">
              {t("dashboardHome.allGrading")}
            </Link>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {pending.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">
                {t("dashboardHome.nothingToGrade")}
              </li>
            ) : null}
            {pending.slice(0, 5).map((submission) => (
              <li
                key={submission.id}
                className="flex flex-wrap items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-alt/70"
              >
                <InitialsAvatar
                  name={submission.studentName ?? t("students.title")}
                  tone="violet"
                  className="h-9 w-9 text-[11px]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">
                    {submission.studentName ?? t("students.title")}
                  </p>
                  <p className="truncate text-xs text-mute">
                    {submission.taskTitle ??
                      (submission.quizId
                        ? t("dashboardHome.assignmentSubmission")
                        : t("dashboardHome.quizSubmission"))}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right md:block">
                  <p className="text-[11px] font-semibold">
                    {submission.className ?? "—"}
                  </p>
                  <p className="text-[10px] text-mute">
                    {formatDate(submission.createdAt)}
                  </p>
                </div>
                <Link
                  href="/teacher/grading"
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                >
                  {t("dashboardHome.grade")}
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          id="courses"
          title={t("courses.myCourses")}
          description={t("dashboardHome.courseCount", {
            count: courses.length,
          })}
          action={
            <Link href="/teacher/courses" className="text-xs font-bold text-brand hover:underline">
              {t("dashboardHome.all")}
            </Link>
          }
        >
          <ul className="space-y-4">
            {courses.length === 0 ? (
              <li className="py-4 text-sm text-mute">
                {t("dashboardHome.noCourses")}
              </li>
            ) : null}
            {courses.slice(0, 5).map((course) => (
              <li key={course.id}>
                <div className="flex items-center gap-3">
                  <IconBubble icon="book" tone="brand" className="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{course.title}</p>
                    <p className="text-[11px] text-mute">
                      {t("dashboardHome.courseMeta", {
                        className:
                          course.className ?? t("students.allClasses"),
                        count: course.lessonCount ?? 0,
                      })}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[10px] font-semibold text-mute">
                  {course.status === "PUBLISHED"
                    ? t("dashboardHome.published")
                    : t("dashboardHome.draft")}
                </p>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title={t("announcements.title")}
          description={t("announcements.postDescription")}
          action={
            <Link href="/teacher/announcements" className="text-xs font-bold text-brand hover:underline">
              {t("dashboardHome.allAnnouncements")}
            </Link>
          }
        >
          {latestAnnouncement ? (
            <div className="flex gap-4">
              <IconBubble icon="mega" tone="sun" className="h-11 w-11" />
              <div className="min-w-0">
                <p className="text-sm font-bold">{latestAnnouncement.title}</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-mute">
                  {latestAnnouncement.body}
                </p>
                <p className="mt-3 text-[11px] font-semibold text-mute">
                  {latestAnnouncement.authorName ??
                    t("dashboardHome.schoolFallback")}{" "}
                  ·{" "}
                  {formatDate(latestAnnouncement.createdAt)}
                </p>
              </div>
            </div>
          ) : (
            <p className="py-6 text-sm text-mute">
              {t("dashboardHome.noAnnouncements")}
            </p>
          )}
        </SectionCard>

        <SectionCard
          title={t("dashboardHome.quickActions")}
          description={t("dashboardHome.quickActionsDescription")}
        >
          <div className="grid gap-2">
            {[
              {
                label: t("courses.addCourse"),
                description: t("dashboardHome.actionQuizzes"),
                icon: "quiz" as const,
                tone: "brand" as const,
                href: "/teacher/quizzes",
              },
              {
                label: t("dashboardHome.actionUpload"),
                description: t("dashboardHome.actionUploadDescription"),
                icon: "upload" as const,
                tone: "sun" as const,
                href: "/teacher/courses",
              },
              {
                label: t("dashboardHome.actionAnnounce"),
                description: t("dashboardHome.actionAnnounceDescription"),
                icon: "mega" as const,
                tone: "green" as const,
                href: "/teacher/announcements",
              },
            ].map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="flex items-center gap-3 rounded-xl border border-line p-3 text-left transition-colors hover:border-brand/50 hover:bg-alt/60"
              >
                <IconBubble icon={action.icon} tone={action.tone} className="h-9 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{action.label}</span>
                  <span className="block text-[11px] text-mute">{action.description}</span>
                </span>
                <Icon name="arrow" className="h-4 w-4 text-mute" />
              </Link>
            ))}
          </div>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
