"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useTranslations } from "next-intl";
import {
  Badge,
  IconBubble,
  SectionCard,
  StatCard,
} from "@/components/dashboard/Primitives";
import type { Tone } from "@/data/dashboard";
import { studentNav } from "@/data/dashboard";
import { useAuth } from "@/lib/auth";
import { PageLoadingSkeleton, Skeleton } from "@/components/ui/Skeleton";
import {
  announcementsApi,
  assignmentsApi,
  classesApi,
  coursesApi,
  quizzesApi,
  submissionsApi,
} from "@/lib/api";

type ApiCourse = {
  id: string;
  title: string;
  teacherName: string | null;
  className: string | null;
  lessonCount: number;
  description: string | null;
};

type ApiAssignment = {
  id: string;
  courseId: string;
  title: string;
  dueDate: string | null;
};

type ApiQuiz = {
  id: string;
  courseId: string;
  title: string;
  dueDate: string | null;
};

type ApiSubmission = {
  id: string;
  quizId: string | null;
  assignmentId: string | null;
  score: number | null;
  createdAt: string;
};

type ApiAnnouncement = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
};

type ApiClass = {
  id: string;
  name: string;
  scheduleDays?: number[];
};

type Deadline = {
  id: string;
  title: string;
  course: string;
  dueDate: string;
  type: "Quiz" | "Assignment";
  href: string;
};

function formatDate(
  value: string | null | undefined,
  t: (key: string) => string,
): string {
  if (!value) return t("dashboard.noDueDate");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("dashboard.noDueDate");
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function relativeDue(
  value: string,
  t: (key: string, values?: Record<string, number>) => string,
): string {
  const diff = new Date(value).getTime() - Date.now();
  const days = Math.ceil(diff / 86_400_000);
  if (days < 0) return t("studentDashboard.overdueDays", { days: Math.abs(days) });
  if (days === 0) return t("studentDashboard.dueToday");
  if (days === 1) return t("studentDashboard.dueTomorrow");
  return t("studentDashboard.dueInDays", { days });
}

const deadlineTone: Record<Deadline["type"], Tone> = {
  Quiz: "brand",
  Assignment: "sun",
};

export function StudentDashboard() {
  const t = useTranslations("student");
  const { user, accessToken: token } = useAuth();
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [quizzes, setQuizzes] = useState<ApiQuiz[]>([]);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);
  const [announcements, setAnnouncements] = useState<ApiAnnouncement[]>([]);
  const [classroom, setClassroom] = useState<ApiClass | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    // GET /classes is admin/teacher only. A student reads their own class
    // through /classes/:id/day, which the API scopes to that student.
    const classRequest: Promise<ApiClass | null> = user?.classId
      ? classesApi
          .day(token, user.classId)
          .then((day) => (day?.classroom ?? null) as ApiClass | null)
          .catch(() => null)
      : Promise.resolve(null);
    Promise.all([
      coursesApi.list(token, { limit: 100 }),
      assignmentsApi.list(token),
      quizzesApi.list(token),
      submissionsApi.list(token),
      announcementsApi.list(token, { limit: 5 }),
      classRequest,
    ])
      .then(([courseRes, assignmentRes, quizRes, submissionRes, announcementRes, classInfo]: any[]) => {
        if (cancelled) return;
        setCourses(courseRes?.items ?? []);
        setAssignments(assignmentRes?.items ?? []);
        setQuizzes(quizRes?.items ?? []);
        setSubmissions(submissionRes?.items ?? []);
        setAnnouncements(announcementRes?.items ?? []);
        setClassroom(classInfo);
      })
      .catch(() => {
        if (!cancelled) {
          setCourses([]);
          setAssignments([]);
          setQuizzes([]);
          setSubmissions([]);
          setAnnouncements([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, user?.classId]);

  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ??
    t("studentDashboard.courseFallback");

  const classId = user?.classId ?? "";
  const classHref = (tab: "overview" | "courses" | "assignments" | "quizzes") =>
    classId
      ? `/student/classes/${classId}?tab=${tab}`
      : "/student/classes";

  const submittedQuizIds = new Set(
    submissions.map((submission) => submission.quizId).filter(Boolean),
  );
  const submittedAssignmentIds = new Set(
    submissions.map((submission) => submission.assignmentId).filter(Boolean),
  );

  const deadlines: Deadline[] = [
    ...assignments
      .filter(
        (assignment) =>
          !submittedAssignmentIds.has(assignment.id) && assignment.dueDate,
      )
      .map((assignment) => ({
        id: assignment.id,
        title: assignment.title,
        course: courseTitle(assignment.courseId),
        dueDate: assignment.dueDate as string,
        type: "Assignment" as const,
        href: classHref("assignments"),
      })),
    ...quizzes
      .filter((quiz) => !submittedQuizIds.has(quiz.id) && quiz.dueDate)
      .map((quiz) => ({
        id: quiz.id,
        title: quiz.title,
        course: courseTitle(quiz.courseId),
        dueDate: quiz.dueDate as string,
        type: "Quiz" as const,
        href: `/student/quizzes/${quiz.id}`,
      })),
  ]
    .filter((deadline) => !Number.isNaN(new Date(deadline.dueDate).getTime()))
    .sort(
      (a, b) =>
        new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    )
    .slice(0, 6);

  const dueThisWeek = deadlines.filter((deadline) => {
    const diff = new Date(deadline.dueDate).getTime() - Date.now();
    return diff >= 0 && diff <= 7 * 86_400_000;
  }).length;

  const graded = submissions
    .filter((submission) => submission.score != null)
    .map((submission) => submission.score as number);
  const averageGrade = graded.length
    ? graded.reduce((sum, score) => sum + score, 0) / graded.length
    : null;

  const latestGrades = submissions
    .filter((submission) => submission.score != null)
    .slice(0, 5)
    .map((submission) => {
      const item = submission.quizId
        ? quizzes.find((quiz) => quiz.id === submission.quizId)
        : assignments.find(
            (assignment) => assignment.id === submission.assignmentId,
          );
      return {
        id: submission.id,
        title: item?.title ?? t("studentDashboard.courseWork"),
        course: item ? courseTitle(item.courseId) : t("studentDashboard.courseFallback"),
        score: Math.round(submission.score as number),
      };
    });

  const current = courses[0] ?? null;
  const studentName = user?.name ?? t("nameFallback");
  const className = user?.className ?? t("dashboard.sidebar.noClass");
  const schoolName = user?.schoolName ?? t("dashboard.schoolFallback");
  const initials = studentName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const classCount = classroom || user?.classId ? 1 : 0;
  const scheduleCount = classroom?.scheduleDays?.length ?? 0;
  const materialCount = courses.reduce(
    (sum, course) => sum + Number(course.lessonCount ?? 0),
    0,
  );
  const taskCount = assignments.length;

  return (
    <DashboardShell
      role="STUDENT"
      roleLabel={t("roleLabel")}
      nav={studentNav}
      headerless
      title={t("dashboard.greeting", { name: studentName })}
      subtitle={t("dashboardHome.heroSubtitle")}
    >
      <section className="flex flex-col items-center gap-6 pb-2 sm:flex-row sm:items-end sm:gap-10">
        <div className="flex w-56 shrink-0 justify-center sm:w-64 lg:w-72">
          {user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={t("dashboardHome.photoAlt", { name: studentName })}
              className="h-56 w-56 object-cover object-top [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] sm:h-64 sm:w-64 lg:h-72 lg:w-72"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-56 w-56 place-items-center text-7xl font-extrabold text-brand/80 [mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)] sm:h-64 sm:w-64 lg:h-72 lg:w-72"
            >
              {initials || "S"}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
            {t("eyebrow")}
          </p>
          <h1 className="f mt-1 text-2xl font-bold sm:text-3xl">
            {t("dashboard.greeting", { name: studentName })}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-mute">
            {schoolName}
            {user?.studentCode ? ` · ${user.studentCode}` : ""}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand">
              <Icon name="school" className="h-3.5 w-3.5" />
              {className}
            </span>
            {user?.email ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-alt px-3 py-1.5 text-xs font-bold text-mute">
                <Icon name="mail" className="h-3.5 w-3.5" />
                {user.email}
              </span>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <Link
              href="/student/classes"
              className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="school" className="h-4 w-4" />
              {t("dashboardHome.myClass")}
            </Link>
            <Link
              href="/student/schedule"
              className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="calendar" className="h-4 w-4" />
              {t("dashboardHome.schedule")}
            </Link>
            <Link
              href="/student/announcements"
              className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Icon name="mega" className="h-4 w-4" />
              {t("dashboardHome.announcements")}
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("dashboardHome.classCount"),
            value: String(classCount),
            caption: className,
            icon: "school",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboardHome.scheduleCount"),
            value: String(scheduleCount),
            caption: t("dashboardHome.scheduleDaysCaption"),
            icon: "calendar",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboardHome.materialCount"),
            value: String(materialCount),
            caption: t("dashboardHome.materialsCaption", { count: courses.length }),
            icon: "book",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboardHome.taskCount"),
            value: String(taskCount),
            caption: t("dashboardHome.tasksCaption"),
            icon: "file",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard
        title={t("studentDashboard.announcements")}
        description={t("dashboard.announcements.latestFrom", { school: user?.schoolName ?? t("dashboard.schoolFallback") })}
        action={
          <Link
            href="/student/announcements"
            className="text-xs font-bold text-brand hover:underline"
          >{t("studentDashboard.allAnnouncements")}</Link>
        }
      >
        {!loading && announcements.length === 0 ? (
          <p className="text-sm text-mute">{t("studentDashboard.noAnnouncementsYet")}</p>
        ) : null}
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {announcements.map((announcement) => (
            <li
              key={announcement.id}
              className="rounded-xl border border-line p-3"
            >
              <p className="text-sm font-bold">{announcement.title}</p>
              <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-mute">
                {announcement.body}
              </p>
              <p className="mt-2 text-[10px] text-mute">
                {formatDate(announcement.createdAt, t)}
              </p>
            </li>
          ))}
        </ul>
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("dashboard.stats.coursesActive"),
            value: String(courses.length),
            caption: t("dashboard.stats.publishedForYourClass"),
            icon: "book",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboard.stats.dueThisWeek"),
            value: String(dueThisWeek),
            caption: deadlines.length ? t("dashboard.stats.upcomingDeadlines") : t("dashboard.stats.nothingDue"),
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboard.stats.workSubmitted"),
            value: String(submissions.length),
            caption: t("dashboard.stats.quizzesAndAssignments"),
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("dashboard.stats.averageGrade"),
            value: averageGrade == null ? "—" : `${Math.round(averageGrade)}%`,
            caption: t("dashboard.stats.gradedItems", { count: graded.length }),
            icon: "award",
            tone: "violet",
          }}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title={t("studentDashboard.myCourses")}
          description={t("dashboard.myCourses.activeCourses", { count: courses.length })}
          action={
            <Link
              href={classHref("courses")}
              className="text-xs font-bold text-brand hover:underline"
            >{t("studentDashboard.viewAll")}</Link>
          }
        >
          <ul className="space-y-3">
            {loading ? (
              <li className="py-4 space-y-2" aria-busy="true"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /></li>
            ) : null}
            {!loading && courses.length === 0 ? (
              <li className="py-6 text-center text-sm text-mute">{t("studentDashboard.youAreNotEnrolledInAny")}</li>
            ) : null}
            {courses.slice(0, 5).map((course) => (
              <li
                key={course.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-brand/40 hover:bg-alt/50"
              >
                <IconBubble icon="book" tone="brand" className="h-11 w-11" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <p className="truncate text-sm font-bold">{course.title}</p>
                    {course.className ? (
                      <span className="rounded-full bg-alt px-2 py-0.5 text-[10px] font-bold text-mute">
                        {course.className}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-mute">
                    {course.teacherName ?? t("dashboard.hero.teacherNotAssigned")} ·{" "}
                    {t("dashboard.hero.materialsAvailable", { count: course.lessonCount })}
                  </p>
                </div>
                <Link
                  href={`/student/courses/${course.id}`}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                >{t("open")}</Link>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title={t("studentDashboard.nearestDeadlines")}
          description={t("dashboard.deadlines.upcoming", { count: deadlines.length })}
          action={
            <Link
              href={classHref("assignments")}
              className="text-xs font-bold text-brand hover:underline"
            >{t("all")}</Link>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {!loading && deadlines.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">{t("studentDashboard.noUpcomingDeadlines")}</li>
            ) : null}
            {deadlines.map((deadline) => {
              const overdue = new Date(deadline.dueDate).getTime() < Date.now();
              return (
                <li key={`${deadline.type}-${deadline.id}`}>
                  <Link
                    href={deadline.href}
                    className="flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-alt/70"
                  >
                    <IconBubble
                      icon={deadline.type === "Quiz" ? "quiz" : "file"}
                      tone={overdue ? "red" : deadlineTone[deadline.type]}
                      className="h-9 w-9"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold leading-snug">
                        {deadline.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-mute">
                        {deadline.course}
                      </p>
                      <p
                        className={
                          overdue
                            ? "mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400"
                            : "mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-mute"
                        }
                      >
                        <Icon name="clock" className="h-3 w-3" />
                        {relativeDue(deadline.dueDate, t)} ·{" "}
                        {formatDate(deadline.dueDate, t)}
                      </p>
                    </div>
                    <Badge tone={overdue ? "red" : deadlineTone[deadline.type]}>
                      {deadline.type === "Quiz" ? t("dashboard.typeQuiz") : t("dashboard.typeAssignment")}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title={t("studentDashboard.latestGrades")}
          description={
            averageGrade == null
              ? t("studentDashboard.noGradesRecorded")
              : t("dashboard.averagePercent", { percent: Math.round(averageGrade) })
          }
          action={
            <Link
              href="/student/grades"
              className="text-xs font-bold text-brand hover:underline"
            >{t("studentDashboard.fullReportCard")}</Link>
          }
        >
          <ul className="divide-y divide-line">
            {!loading && latestGrades.length === 0 ? (
              <li className="py-6 text-center text-sm text-mute">{t("studentDashboard.noGradesYet")}</li>
            ) : null}
            {latestGrades.map((grade) => (
              <li
                key={grade.id}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{grade.title}</p>
                  <p className="mt-0.5 text-xs text-mute">{grade.course}</p>
                </div>
                <Badge tone={grade.score >= 80 ? "green" : "brand"}>
                  {grade.score} / 100
                </Badge>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title={t("studentDashboard.myClass")}
          description={user?.className ?? t("dashboard.heroNoClassAssigned")}
        >
          <p className="text-sm text-mute">{t("studentDashboard.openYourClassToSeeYour")}</p>
          <Link
            href="/student/classes"
            className="btn btn-o mt-4 inline-flex items-center gap-2 px-3 py-2 text-xs"
          >{t("studentDashboard.openMyClass")}</Link>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
