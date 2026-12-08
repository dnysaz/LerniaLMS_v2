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
import {
  announcementsApi,
  assignmentsApi,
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

type Deadline = {
  id: string;
  title: string;
  course: string;
  dueDate: string;
  type: "Quiz" | "Assignment";
  href: string;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "No due date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No due date";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function relativeDue(value: string): string {
  const diff = new Date(value).getTime() - Date.now();
  const days = Math.ceil(diff / 86_400_000);
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      coursesApi.list(token, { limit: 100 }),
      assignmentsApi.list(token),
      quizzesApi.list(token),
      submissionsApi.list(token),
      announcementsApi.list(token, { limit: 5 }),
    ])
      .then(([courseRes, assignmentRes, quizRes, submissionRes, announcementRes]: any[]) => {
        if (cancelled) return;
        setCourses(courseRes?.items ?? []);
        setAssignments(assignmentRes?.items ?? []);
        setQuizzes(quizRes?.items ?? []);
        setSubmissions(submissionRes?.items ?? []);
        setAnnouncements(announcementRes?.items ?? []);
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
  }, [token]);

  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ?? "Course";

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
        title: item?.title ?? "Course work",
        course: item ? courseTitle(item.courseId) : "Course",
        score: Math.round(submission.score as number),
      };
    });

  const current = courses[0] ?? null;

  return (
    <DashboardShell
      role="STUDENT"
      roleLabel={t("student.roleLabel")}
      nav={studentNav}
      eyebrow={t("student.eyebrow")}
      title={`Hello, ${user?.name ?? t("student.nameFallback")}`}
      subtitle={`Welcome to ${user?.schoolName ?? "your school"} — your classes, deadlines, and school updates in one place.`}
      actions={
        <>
          <Link
            href="/student/classes"
            className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Icon name="school" className="h-4 w-4" />
            My classes
          </Link>
          <Link
            href={current ? `/student/courses/${current.id}` : classHref("courses")}
            className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Icon name="play" className="h-4 w-4" />
            Continue learning
          </Link>
        </>
      }
      sidebarCard={
        <div className="rounded-xl border border-line bg-alt/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold">My class</p>
            <Badge tone="brand">{user?.className ?? "No class"}</Badge>
          </div>
          <p className="mt-2 text-sm font-bold">
            {user?.studentCode ?? user?.id ?? "Student"}
          </p>
          <p className="mt-1 text-[11px] text-mute">
            {courses.length} course{courses.length === 1 ? "" : "s"} published
            for your class.
          </p>
          <Link
            href="/student/classes"
            className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
          >
            Open my class →
          </Link>
        </div>
      }
    >
      <section className="relative overflow-hidden rounded-2xl bg-brand p-6 text-onb sm:p-8">
        <span
          aria-hidden="true"
          className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-white/10"
        />

        <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold">
              <Icon name="book" className="h-3 w-3" />
              {current ? "Current course" : "Get started"}
            </span>
            <p className="mt-4 text-xs font-semibold opacity-80">
              {current
                ? `${current.className ?? user?.className ?? "Your class"} · ${current.teacherName ?? "Teacher not assigned"}`
                : "No published course yet"}
            </p>
            <h2 className="f mt-1 max-w-xl text-2xl font-bold leading-tight sm:text-3xl">
              {current?.title ?? "Your courses will appear here"}
            </h2>
            <p className="mt-2 max-w-xl text-sm opacity-85">
              {current?.description ||
                "Once your school publishes a course for your class, you can open its materials here."}
            </p>
            {current ? (
              <p className="mt-4 text-[11px] font-bold opacity-90">
                {current.lessonCount} material
                {current.lessonCount === 1 ? "" : "s"} available
              </p>
            ) : null}
          </div>

          <Link
            href={current ? `/student/courses/${current.id}` : classHref("courses")}
            className="btn bg-white text-[#2548f5] shadow hover:bg-white/90"
          >
            {current ? "Open course" : "Browse courses"}{" "}
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <SectionCard
        title="Announcements"
        description={`Latest from ${user?.schoolName ?? "your school"}`}
        action={
          <Link
            href="/student/announcements"
            className="text-xs font-bold text-brand hover:underline"
          >
            All announcements
          </Link>
        }
      >
        {!loading && announcements.length === 0 ? (
          <p className="text-sm text-mute">No announcements yet.</p>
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
                {formatDate(announcement.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Courses active",
            value: String(courses.length),
            caption: "published for your class",
            icon: "book",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Due this week",
            value: String(dueThisWeek),
            caption: deadlines.length ? "upcoming deadlines" : "nothing due",
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: "Work submitted",
            value: String(submissions.length),
            caption: "quizzes & assignments",
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Average grade",
            value: averageGrade == null ? "—" : `${Math.round(averageGrade)}%`,
            caption: `${graded.length} graded item${graded.length === 1 ? "" : "s"}`,
            icon: "award",
            tone: "violet",
          }}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="My courses"
          description={`${courses.length} active course${courses.length === 1 ? "" : "s"}`}
          action={
            <Link
              href={classHref("courses")}
              className="text-xs font-bold text-brand hover:underline"
            >
              View all
            </Link>
          }
        >
          <ul className="space-y-3">
            {loading ? (
              <li className="py-6 text-center text-sm text-mute">
                Loading courses…
              </li>
            ) : null}
            {!loading && courses.length === 0 ? (
              <li className="py-6 text-center text-sm text-mute">
                You are not enrolled in any published course yet.
              </li>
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
                    {course.teacherName ?? "Teacher not assigned"} ·{" "}
                    {course.lessonCount} material
                    {course.lessonCount === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/student/courses/${course.id}`}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-brand hover:border-brand"
                >
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Nearest deadlines"
          description={`${deadlines.length} upcoming`}
          action={
            <Link
              href={classHref("assignments")}
              className="text-xs font-bold text-brand hover:underline"
            >
              All
            </Link>
          }
          bodyClassName="p-2 sm:p-3"
        >
          <ul className="divide-y divide-line">
            {!loading && deadlines.length === 0 ? (
              <li className="px-3 py-8 text-center text-sm text-mute">
                No upcoming deadlines.
              </li>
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
                        {relativeDue(deadline.dueDate)} ·{" "}
                        {formatDate(deadline.dueDate)}
                      </p>
                    </div>
                    <Badge tone={overdue ? "red" : deadlineTone[deadline.type]}>
                      {deadline.type}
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
          title="Latest grades"
          description={
            averageGrade == null
              ? "No grades recorded"
              : `Average ${Math.round(averageGrade)}%`
          }
          action={
            <Link
              href="/student/grades"
              className="text-xs font-bold text-brand hover:underline"
            >
              Full report card
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {!loading && latestGrades.length === 0 ? (
              <li className="py-6 text-center text-sm text-mute">
                No grades yet.
              </li>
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
          title="My class"
          description={user?.className ?? "No class assigned"}
        >
          <p className="text-sm text-mute">
            Open your class to see your classmates, courses, assignments, and
            quizzes.
          </p>
          <Link
            href="/student/classes"
            className="btn btn-o mt-4 inline-flex items-center gap-2 px-3 py-2 text-xs"
          >
            Open my class →
          </Link>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
