"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  assignmentsApi,
  classesApi,
  submissionsApi,
  type ClassDay,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

import { ClassBoard } from "./ClassBoard";
import { Badge, InitialsAvatar, SectionCard, cx } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

type ApiAssignment = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string;
};

type ApiSubmission = {
  id: string;
  assignmentId: string | null;
  quizId: string | null;
  score: number | null;
  status: string;
};

type Tab = "overview" | "courses" | "assignments" | "quizzes";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "courses", label: "My courses" },
  { id: "assignments", label: "Assignments" },
  { id: "quizzes", label: "Quizzes" },
];

function formatDate(value: string | null): string {
  if (!value) return "No deadline";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "No deadline"
    : date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

export function StudentClassesPage() {
  const t = useTranslations("dashboard.esPage");
  const { accessToken: token, user } = useAuth();
  const classId = user?.classId ?? "";
  const [day, setDay] = useState<ClassDay | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !classId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    classesApi
      .day(token, classId)
      .then((result) => {
        if (!cancelled) setDay(result);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [classId, token]);

  const classroom = day?.classroom;

  return (
    <RoleDashboardPage
      role="STUDENT"
      title={t("myClasses")}
      subtitle={t("openAClassToSeeYour")}
    >
      {!classId ? (
        <SectionCard title={t("noClassYet")}>
          <p className="text-sm text-mute">{t("askYourSchoolAdminToAssign")}</p>
        </SectionCard>
      ) : loading && !day ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
      ) : (
        <Link
          href={`/student/classes/${classId}`}
          className="panel group block rounded-2xl p-6 transition-colors hover:border-brand/40"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-mute">{t("yourClass")}</p>
              <h2 className="mt-1 text-2xl font-black">
                {classroom?.name ?? user?.className ?? t("myClass")}
              </h2>
              <p className="mt-1 text-sm text-mute">
                {classroom?.code ? `${classroom.code} · ` : ""}
                {classroom?.studentCount ?? day?.students.length ?? 0} students
                {classroom?.homeroomTeacherName
                  ? ` · Homeroom ${classroom.homeroomTeacherName}`
                  : ""}
              </p>
            </div>
            <span className="btn btn-p px-4 py-2 text-xs">{t("openClass")}</span>
          </div>

          {day && day.students.length > 0 ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("classmates")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {day.students.slice(0, 8).map((student) => (
                  <span
                    key={student.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-alt py-1 pl-1 pr-3 text-xs font-semibold"
                  >
                    <InitialsAvatar name={student.name} className="h-6 w-6" />
                    {student.name}
                  </span>
                ))}
                {day.students.length > 8 ? (
                  <span className="inline-flex items-center rounded-full bg-alt px-3 py-1 text-xs font-semibold text-mute">
                    +{day.students.length - 8} more
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </Link>
      )}
    </RoleDashboardPage>
  );
}

export function StudentClassWorkspace({
  classId,
  initialTab,
}: {
  classId: string;
  initialTab?: string;
}) {
  const t = useTranslations("dashboard.workspace");
  const { accessToken: token, user } = useAuth();
  const [tab, setTab] = useState<Tab>(() =>
    TABS.some((item) => item.id === initialTab)
      ? (initialTab as Tab)
      : "overview",
  );
  const [day, setDay] = useState<ClassDay | null>(null);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [openAssignment, setOpenAssignment] = useState<string | null>(null);
  const [showFullNotes, setShowFullNotes] = useState(false);
  const [answer, setAnswer] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const [dayRes, assignmentRes, submissionRes] = await Promise.all([
        classesApi.day(token, classId),
        assignmentsApi.list(token),
        submissionsApi.list(token),
      ]);
      setDay(dayRes);
      setAssignments(
        ((assignmentRes as { items?: ApiAssignment[] }).items ?? []) as ApiAssignment[],
      );
      setSubmissions(
        ((submissionRes as { items?: ApiSubmission[] }).items ?? []) as ApiSubmission[],
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("failedToLoadThisClass"),
      );
    }
  }, [classId, token]);

  useEffect(() => {
    void load();
  }, [load]);

  const classroom = day?.classroom;
  const courses = day?.courses ?? [];
  const courseIds = new Set(courses.map((course) => course.id));
  const classAssignments = assignments.filter((assignment) =>
    courseIds.has(assignment.courseId),
  );
  const classQuizzes = day?.quizzes ?? [];
  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ?? t("course");

  const sessionNotes = day?.session?.notes ?? "";
  const notesAreLong =
    sessionNotes.length > 220 || sessionNotes.split("\n").length > 4;

  const submitAssignment = async (assignmentId: string) => {
    if (!token) return;
    if (!answer.trim() && !fileUrl.trim()) {
      setFormError("Write your answer or add a link before submitting.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await submissionsApi.create(token, {
        assignmentId,
        content: answer.trim() || undefined,
        fileUrl: fileUrl.trim() || undefined,
      });
      setOpenAssignment(null);
      setAnswer("");
      setFileUrl("");
      await load();
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : t("failedToSubmitAssignment"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleDashboardPage
      role="STUDENT"
      title={t("classWorkspace")}
      subtitle={t("everythingInThisClassClassmatesCourses")}
      actions={
        <Link
          href="/student/classes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >{t("allClasses")}</Link>
      }
    >
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      {!day ? (
        error ? null : <div className="h-40 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
      ) : (
        <>
          <article className="panel rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-mute">
                  Hello, {user?.name ?? t("student")}
                </p>
                <h2 className="mt-1 text-2xl font-black sm:text-3xl">
                  Welcome to {classroom?.name}
                </h2>
                <p className="mt-1 text-sm text-mute">
                  {classroom?.code} · {classroom?.studentCount} students
                  {classroom?.homeroomTeacherName
                    ? ` · Homeroom ${classroom.homeroomTeacherName}`
                    : ""}
                </p>
              </div>
              <Badge
                tone={
                  day.myAttendance?.status === "PRESENT"
                    ? "green"
                    : day.myAttendance?.status === "SICK"
                      ? "sun"
                      : day.myAttendance?.status === "EXCUSED"
                        ? "violet"
                        : day.myAttendance?.status === "ABSENT"
                        ? "red"
                        : "neutral"
                }
              >
                {day.myAttendance
                  ? `Today: ${day.myAttendance.status === "SICK" ? "sick" : day.myAttendance.status === "EXCUSED" ? "excused" : day.myAttendance.status === "ABSENT" ? "absent (unexcused)" : day.myAttendance.status.toLowerCase()}`
                  : t("attendanceNotMarkedToday")}
              </Badge>
            </div>
          </article>

          <div className="flex flex-wrap gap-1 rounded-xl bg-alt p-1">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cx(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                  tab === item.id
                    ? "bg-surface shadow"
                    : "text-mute hover:text-fg",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "overview" ? (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <SectionCard
                  title={t("classmates")}
                  description={`${day.students.length} student${day.students.length === 1 ? "" : "s"} in ${classroom?.name}`}
                >
                  <ul className="space-y-2">
                    {day.students.map((student) => (
                      <li
                        key={student.id}
                        className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2"
                      >
                        <InitialsAvatar name={student.name} className="h-8 w-8" />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {student.name}
                        </span>
                        {student.id === user?.id ? (
                          <Badge tone="brand">{t("you")}</Badge>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {day.students.length === 0 ? (
                    <p className="text-sm text-mute">{t("noClassmatesHaveJoinedYet")}</p>
                  ) : null}
                </SectionCard>

                <SectionCard
                  title={t("todaySClass")}
                  description={formatDate(day.date)}
                >
                  <div className="space-y-3 text-sm">
                    <p>
                      <span className="font-bold">{t("topic")}</span>{" "}
                      {day.session?.topic ?? t("noActivitySavedYet")}
                    </p>
                    {sessionNotes ? (
                      <div>
                        <p
                          className={cx(
                            "whitespace-pre-wrap break-words text-mute",
                            !showFullNotes && notesAreLong && "line-clamp-4",
                          )}
                        >
                          {sessionNotes}
                        </p>
                        {notesAreLong ? (
                          <button
                            type="button"
                            onClick={() => setShowFullNotes((value) => !value)}
                            className="mt-2 text-xs font-bold text-brand hover:underline"
                          >
                            {showFullNotes ? "Show less" : "Read more"}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="green">
                        {day.attendanceSummary.present} present
                      </Badge>
                      <Badge tone="sun">
                        {day.attendanceSummary.sick} sick
                      </Badge>
                      <Badge tone="violet">
                        {day.attendanceSummary.excused} excused
                      </Badge>
                      <Badge tone="red">
                        {day.attendanceSummary.absent} absent
                      </Badge>
                      <Badge tone="neutral">
                        {courses.length} course{courses.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    {day.session?.courseTitle ? (
                      <p className="text-xs text-mute">
                        Material: {day.session.courseTitle}
                      </p>
                    ) : null}
                  </div>
                </SectionCard>
              </div>

              <ClassBoard classId={classId} canEdit={false} />
            </div>
          ) : null}

          {tab === "courses" ? (
            <div className="grid gap-4 md:grid-cols-2">
              {courses.map((course) => (
                <SectionCard
                  key={course.id}
                  title={course.title}
                  description={course.className ?? "School-wide course"}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">
                      {course.lessonCount} material
                      {course.lessonCount === 1 ? "" : "s"}
                    </Badge>
                    <Badge tone={course.status === "PUBLISHED" ? "green" : "neutral"}>
                      {course.status === "PUBLISHED" ? "Published" : course.status}
                    </Badge>
                  </div>
                  <Link
                    href={`/student/courses/${course.id}`}
                    className="btn btn-o mt-4 inline-flex items-center gap-2 px-3 py-2 text-xs"
                  >{t("openCourse")}</Link>
                </SectionCard>
              ))}
              {courses.length === 0 ? (
                <SectionCard title={t("noCoursesYet")}>
                  <p className="text-sm text-mute">{t("yourTeacherHasNotAddedA")}</p>
                </SectionCard>
              ) : null}
            </div>
          ) : null}

          {tab === "assignments" ? (
            <SectionCard
              title={t("assignments")}
              description={t("workForClass", {
                class: classroom?.name ?? t("thisClass"),
              })}
            >
              <ul className="space-y-3">
                {classAssignments.map((assignment) => {
                  const submission = submissions.find(
                    (item) => item.assignmentId === assignment.id,
                  );
                  const overdue =
                    !submission &&
                    assignment.dueDate &&
                    new Date(assignment.dueDate).getTime() < Date.now();
                  return (
                    <li
                      key={assignment.id}
                      className="rounded-xl border border-line px-4 py-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold">{assignment.title}</p>
                          <p className="text-xs text-mute">
                            {courseTitle(assignment.courseId)} ·{" "}
                            {formatDate(assignment.dueDate)}
                          </p>
                        </div>
                        <Badge
                          tone={
                            submission
                              ? submission.score == null
                                ? "sun"
                                : "green"
                              : overdue
                                ? "red"
                                : "violet"
                          }
                        >
                          {submission
                            ? submission.score == null
                              ? "Submitted"
                              : `Score ${submission.score}`
                            : overdue
                              ? t("overdue")
                              : "Not submitted"}
                        </Badge>
                      </div>

                      {assignment.description ? (
                        <p className="mt-2 whitespace-pre-wrap text-xs text-mute">
                          {assignment.description}
                        </p>
                      ) : null}

                      {!submission ? (
                        openAssignment === assignment.id ? (
                          <div className="mt-3 space-y-2">
                            <textarea
                              value={answer}
                              onChange={(event) => setAnswer(event.target.value)}
                              rows={4}
                              placeholder={t("writeYourAnswer")}
                              className="board-input w-full resize-y rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none"
                            />
                            <input
                              value={fileUrl}
                              onChange={(event) => setFileUrl(event.target.value)}
                              placeholder={t("linkToYourWorkOptional")}
                              className="w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                            />
                            {formError ? (
                              <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                                {formError}
                              </p>
                            ) : null}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void submitAssignment(assignment.id)}
                                disabled={submitting}
                                className="btn btn-p px-3 py-1.5 text-xs disabled:opacity-50"
                              >
                                {submitting ? "Submitting…" : t("submit")}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenAssignment(null);
                                  setFormError(null);
                                }}
                                className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-mute hover:bg-alt"
                              >{t("cancel")}</button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenAssignment(assignment.id);
                              setFormError(null);
                            }}
                            className="mt-2 text-xs font-bold text-brand hover:underline"
                          >{t("submitWork")}</button>
                        )
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {classAssignments.length === 0 ? (
                <p className="text-sm text-mute">{t("noAssignmentsForThisClassYet")}</p>
              ) : null}
            </SectionCard>
          ) : null}

          {tab === "quizzes" ? (
            <SectionCard
              title={t("quizzes")}
              description={t("quizzesAttachedToClass", {
                class: classroom?.name ?? t("thisClass"),
              })}
            >
              <ul className="space-y-3">
                {classQuizzes.map((quiz) => {
                  const submission = submissions.find(
                    (item) => item.quizId === quiz.id,
                  );
                  return (
                    <li
                      key={quiz.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{quiz.title}</p>
                        <p className="text-xs text-mute">
                          {courseTitle(quiz.courseId)} · {quiz.questionCount}{" "}
                          question{quiz.questionCount === 1 ? "" : "s"} ·{" "}
                          {formatDate(quiz.dueDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {submission ? (
                          <Badge tone="green">
                            {submission.score == null
                              ? "Completed"
                              : `Score ${submission.score}`}
                          </Badge>
                        ) : (
                          <Badge tone="violet">{t("notStarted")}</Badge>
                        )}
                        <Link
                          href={`/student/quizzes/${quiz.id}`}
                          className="btn btn-o px-3 py-1.5 text-xs"
                        >
                          {submission ? t("review") : "Start"}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {classQuizzes.length === 0 ? (
                <p className="text-sm text-mute">{t("noQuizzesForThisClassYet")}</p>
              ) : null}
            </SectionCard>
          ) : null}
        </>
      )}
    </RoleDashboardPage>
  );
}
