"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import {
  assignmentsApi,
  classesApi,
  submissionsApi,
  type ClassDay,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

import { ClassBoard } from "./ClassBoard";
import { Badge, SectionCard, StudentAvatar, cx } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormModal } from "@/components/ui/FormModal";
import { Skeleton } from "@/components/ui/Skeleton";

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

function formatLastLogin(
  value: string | null,
  t: (key: string) => string,
): string {
  if (!value) return t("neverLoggedIn");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("neverLoggedIn");
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfThatDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfThatDay.getTime()) / 86_400_000,
  );
  if (diffDays <= 0) return t("today");
  if (diffDays === 1) return t("yesterday");
  if (diffDays === 2) return t("twoDaysAgo");
  return formatDate(value);
}

function isOnline(lastSeenAt: string | null, serverOnline?: boolean): boolean {
  if (typeof serverOnline === "boolean") return serverOnline;
  if (!lastSeenAt) return false;
  const time = new Date(lastSeenAt).getTime();
  if (Number.isNaN(time)) return false;
  return Date.now() - time <= 5 * 60 * 1000;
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
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[0].map((index) => (
            <div
              key={index}
              className="overflow-hidden rounded-2xl border border-line bg-bg"
              aria-busy="true"
            >
              <Skeleton className="h-24 w-full rounded-none" />
              <div className="space-y-3 p-4 pt-8">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <li>
            <Link
              href={`/student/classes/${classId}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-bg transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <div className="flex flex-1 items-stretch gap-4 px-4 pb-4 pt-4">
                <div
                  aria-hidden="true"
                  className="relative w-[30%] shrink-0 self-stretch overflow-hidden text-brand"
                  style={{
                    WebkitMaskImage:
                      "linear-gradient(to bottom right, black 30%, transparent 90%)",
                    maskImage:
                      "linear-gradient(to bottom right, black 30%, transparent 90%)",
                  }}
                >
                  {classroom?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={classroom.imageUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center">
                      <Icon name="school" className="h-full w-full" />
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {classroom && !classroom.isActive ? (
                      <Badge tone="neutral">{t("inactive")}</Badge>
                    ) : null}
                    <Badge tone="brand">{t("yourClass")}</Badge>
                  </div>
                  <h2 className="line-clamp-2 text-base font-bold leading-snug transition-colors group-hover:text-brand">
                    {classroom?.name ?? user?.className ?? t("myClass")}
                  </h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-mute">
                    <Icon name="file" className="h-3.5 w-3.5 shrink-0" />
                    {classroom?.code ?? "—"}
                  </p>

                  {classroom?.homeroomTeacherName ? (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-mute">
                      <Icon name="user" className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{classroom.homeroomTeacherName}</span>
                    </p>
                  ) : null}

                  {classroom?.description ? (
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-mute">
                      {classroom.description}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-mute">
                      <Icon name="users" className="h-4 w-4 shrink-0" />
                      {classroom?.studentCount ?? day?.students.length ?? 0} students
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
                      {t("openClass")}
                      <Icon
                        name="arrow"
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          </li>
        </ul>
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
  const tCommon = useTranslations("common");
  const { accessToken: token, user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(() =>
    TABS.some((item) => item.id === initialTab)
      ? (initialTab as Tab)
      : "overview",
  );

  function selectTab(next: Tab) {
    setTab(next);
    router.replace(`/student/classes/${classId}?tab=${next}`, { scroll: false });
  }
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
  const [selectedStudent, setSelectedStudent] = useState<ClassDay["students"][number] | null>(null);
  const [visibleStudents, setVisibleStudents] = useState(10);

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

  // Refresh class data periodically so online status stays current.
  useEffect(() => {
    if (!token) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, token]);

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
          <div className="flex flex-wrap gap-1 border-b border-line">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={cx(
                  "-mb-px border-b-2 px-4 py-3 text-sm font-bold transition-colors sm:px-5 sm:text-base",
                  tab === item.id
                    ? "border-brand text-brand"
                    : "border-transparent text-mute hover:border-line hover:text-fg",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
            <div className="flex min-w-0 items-stretch gap-4">
              <div
                aria-hidden="true"
                className="relative w-20 shrink-0 self-stretch overflow-hidden text-brand sm:w-24"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(to bottom right, black 30%, transparent 90%)",
                  maskImage:
                    "linear-gradient(to bottom right, black 30%, transparent 90%)",
                }}
              >
                {classroom?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={classroom.imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center">
                    <Icon name="school" className="h-full w-full" />
                  </span>
                )}
              </div>

              <div className="min-w-0 py-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mute">
                  {classroom?.code ?? t("myClass")}
                </p>
                <h2 className="mt-1 text-xl font-black sm:text-2xl">
                  {classroom?.name ?? t("myClass")}
                </h2>
                <p className="mt-1 text-sm text-mute">
                  {classroom?.studentCount ?? 0} students
                  {classroom?.homeroomTeacherName
                    ? ` · Homeroom ${classroom.homeroomTeacherName}`
                    : ""}
                </p>
              </div>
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

          {tab === "overview" ? (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-3">
                <SectionCard
                  className="lg:col-span-2"
                  title={t("todaySClass")}
                  description={formatDate(day.date)}
                >
                  {day.session?.topic || sessionNotes || day.session?.courseTitle ? (
                    <div className="space-y-2 text-sm">
                      <p className="font-semibold text-fg">
                        {day.session?.topic ?? t("noActivitySavedYet")}
                      </p>
                      {sessionNotes ? (
                        <div>
                          <p
                            className={cx(
                              "whitespace-pre-wrap break-words text-mute",
                              !showFullNotes && notesAreLong && "line-clamp-3",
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
                      {day.session?.courseTitle ? (
                        <p className="text-xs text-mute">Material: {day.session.courseTitle}</p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-mute">{t("noActivitySavedYet")}</p>
                  )}
                </SectionCard>

                <SectionCard
                  title={t("classmates")}
                  description={`${day.students.length} student${day.students.length === 1 ? "" : "s"}`}
                >
                  {day.students.length === 0 ? (
                    <p className="text-sm text-mute">{t("noClassmatesHaveJoinedYet")}</p>
                  ) : (
                    <div className="space-y-3">
                      <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
                        {day.students.slice(0, visibleStudents).map((student) => {
                          const online = isOnline(
                            student.lastSeenAt ?? student.lastLoginAt,
                            student.isOnline,
                          );
                          return (
                            <li key={student.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedStudent(student)}
                                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors hover:bg-alt"
                              >
                                <span className="relative shrink-0">
                                  <StudentAvatar
                                    name={student.name}
                                    avatarUrl={student.avatarUrl}
                                    className="h-9 w-9"
                                  />
                                  <span
                                    className={cx(
                                      "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface",
                                      online ? "bg-emerald-500" : "bg-slate-400",
                                    )}
                                    title={online ? t("online") : t("lastLogin")}
                                    aria-label={online ? t("online") : t("lastLogin")}
                                  />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-2">
                                    <span className="truncate font-medium">{student.name}</span>
                                    {student.id === user?.id ? (
                                      <span className="shrink-0 text-[11px] font-bold text-brand">{t("you")}</span>
                                    ) : null}
                                  </span>
                                  <span className="mt-0.5 block truncate text-[11px] text-mute">
                                    {online
                                      ? t("online")
                                      : student.lastSeenAt || student.lastLoginAt
                                        ? `${t("lastLogin")}: ${formatLastLogin(student.lastSeenAt ?? student.lastLoginAt, t)}`
                                        : t("neverLoggedIn")}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {day.students.length > visibleStudents ? (
                        <button
                          type="button"
                          onClick={() => setVisibleStudents((n) => n + 10)}
                          className="text-xs font-bold text-brand hover:underline"
                        >
                          {t("loadMore")}
                        </button>
                      ) : null}
                    </div>
                  )}
                </SectionCard>
              </div>

              <ClassBoard classId={classId} canEdit={false} />

              <FormModal
                open={!!selectedStudent}
                title={selectedStudent?.name ?? "Student"}
                description={selectedStudent?.studentCode ?? selectedStudent?.email ?? undefined}
                onClose={() => setSelectedStudent(null)}
                size="md"
                cancelLabel={tCommon("close")}
              >
                {(() => {
                  const s = selectedStudent
                    ? day.students.find((x) => x.id === selectedStudent.id) ?? selectedStudent
                    : null;
                  if (!s) return null;
                  const online = isOnline(s.lastSeenAt ?? s.lastLoginAt, s.isOnline);
                  return (
                    <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
                      <span className="relative shrink-0">
                        <StudentAvatar
                          name={s.name}
                          avatarUrl={s.avatarUrl}
                          className="h-20 w-20 text-lg"
                        />
                        <span
                          className={cx(
                            "absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-surface",
                            online ? "bg-emerald-500" : "bg-slate-400",
                          )}
                          title={online ? t("online") : t("lastLogin")}
                          aria-label={online ? t("online") : t("lastLogin")}
                        />
                      </span>
                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <p className="text-sm font-semibold">{s.name}</p>
                          <p className="text-xs text-mute">{s.email}</p>
                        </div>
                        <div className="grid gap-2 text-xs sm:grid-cols-2">
                          <div className="rounded-xl border border-line px-3 py-2">
                            <p className="font-bold text-mute">{t("studentCode")}</p>
                            <p className="mt-0.5 font-semibold">{s.studentCode ?? "—"}</p>
                          </div>
                          <div className="rounded-xl border border-line px-3 py-2">
                            <p className="font-bold text-mute">{t("statusLabel")}</p>
                            <p className="mt-0.5 font-semibold">{s.status}</p>
                          </div>
                          <div className="rounded-xl border border-line px-3 py-2 sm:col-span-2">
                            <p className="font-bold text-mute">{t("lastLogin")}</p>
                            <p className="mt-0.5 font-semibold">
                              {online
                                ? t("online")
                                : s.lastSeenAt || s.lastLoginAt
                                  ? formatLastLogin(s.lastSeenAt ?? s.lastLoginAt, t)
                                  : t("neverLoggedIn")}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </FormModal>
            </div>
          ) : null}

          {tab === "courses" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {courses.map((course) => (
                <Link
                  key={course.id}
                  href={`/student/courses/${course.id}`}
                  className="group overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-brand/40"
                >
                  <span className="relative block h-32 w-full overflow-hidden bg-gradient-to-br from-brand/25 via-brand/10 to-brand/5 sm:h-36">
                    {course.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={course.imageUrl}
                        alt={course.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-brand/70">
                        <Icon name="book" className="h-10 w-10" />
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-3 p-4">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold transition-colors group-hover:text-brand">
                        {course.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mute">
                        <span>{course.className ?? "School-wide course"}</span>
                        <span>·</span>
                        <span>
                          {course.lessonCount} material
                          {course.lessonCount === 1 ? "" : "s"}
                        </span>
                      </span>
                    </span>
                    <Icon
                      name="arrow"
                      className="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-brand"
                    />
                  </span>
                </Link>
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
