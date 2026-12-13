"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  attendanceApi,
  classSessionsApi,
  classesApi,
  quizzesApi,
  type ClassDay,
  type ClassDayCourse,
  type ClassDayQuiz,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { safeExternalUrl } from "@/lib/safe-url";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

import { TableShell } from "./PageKit";
import { Badge, SectionCard, StatCard, StudentAvatar, cx } from "./Primitives";
import { ClassBoard } from "./ClassBoard";
import { RoleDashboardPage } from "./RoleDashboardPage";

const TEACHER_ROLE = "TEACHER" as const;

type Tab = "activity" | "board" | "attendance" | "courses" | "quizzes";

type Draft = {
  topic: string;
  notes: string;
  courseId: string;
  quizId: string;
  lessonIds: string[];
};

const TABS: Array<{ id: Tab; labelKey: string }> = [
  { id: "activity", labelKey: "tabToday" },
  { id: "board", labelKey: "tabBoard" },
  { id: "attendance", labelKey: "tabAttendance" },
  { id: "courses", labelKey: "tabCourses" },
  { id: "quizzes", labelKey: "tabQuizzes" },
];

const ATTENDANCE_OPTIONS = [
  { value: "PRESENT", labelKey: "present" },
  { value: "SICK", labelKey: "sick" },
  { value: "EXCUSED", labelKey: "excused" },
  { value: "ABSENT", labelKey: "absent" },
] as const;

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function parseISO(value: string): Date {
  const parts = value.split("-").map(Number);
  return new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1);
}

function toISO(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function addDays(value: string, amount: number): string {
  const next = parseISO(value);
  next.setDate(next.getDate() + amount);
  return toISO(next);
}

function weekdayNumber(value: string): number {
  const day = parseISO(value).getDay();
  return day === 0 ? 7 : day;
}

function nextScheduled(value: string, direction: number, days: number[]): string {
  if (days.length === 0) return addDays(value, direction);
  let cursor = addDays(value, direction);
  for (let step = 0; step < 14; step += 1) {
    if (days.includes(weekdayNumber(cursor))) return cursor;
    cursor = addDays(cursor, direction);
  }
  return cursor;
}

function forwardScheduled(value: string, days: number[]): string {
  if (days.length === 0 || days.includes(weekdayNumber(value))) return value;
  return nextScheduled(value, 1, days);
}

function prettyDate(value: string): string {
  return parseISO(value).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function lastSeen(
  value: string | null,
  t: (key: string) => string,
): string {
  if (!value) return t("neverSignedIn");
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function attendanceLabel(
  status: string | null,
  t: (key: string) => string,
): string {
  if (status === "PRESENT") return t("present");
  if (status === "SICK") return t("sick");
  if (status === "EXCUSED") return t("excused");
  if (status === "ABSENT") return t("absent");
  return t("notMarked");
}

function attendanceTone(
  status: string | null,
): "green" | "sun" | "violet" | "red" | "neutral" {
  if (status === "PRESENT") return "green";
  if (status === "SICK") return "sun";
  if (status === "EXCUSED") return "violet";
  if (status === "ABSENT") return "red";
  return "neutral";
}

export function TeacherClassWorkspace({ classId }: { classId: string }) {
  const t = useTranslations("teacher.page.teacherClassWorkspace");
  const { accessToken: token, user } = useAuth();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState<ClassDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("activity");
  const [draft, setDraft] = useState<Draft>({
    topic: "",
    notes: "",
    courseId: "",
    quizId: "",
    lessonIds: [],
  });
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [activityNote, setActivityNote] = useState("");
  const [savingSession, setSavingSession] = useState(false);
  const [deletingSession, setDeletingSession] = useState(false);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [lessonSearch, setLessonSearch] = useState("");
  const [exam, setExam] = useState({ title: "", courseId: "", dueDate: "" });
  const [createdQuizId, setCreatedQuizId] = useState<string | null>(null);
  const [busyCourseId, setBusyCourseId] = useState<string | null>(null);

  const load = useCallback(
    async (day: string) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const result = await classesApi.day(token, classId, day);
        const schedule = result.classroom.scheduleDays ?? [];
        if (
          schedule.length > 0 &&
          !schedule.includes(weekdayNumber(result.date))
        ) {
          setDate(forwardScheduled(result.date, schedule));
          return;
        }
        setData(result);
        setDraft({
          topic: result.session?.topic ?? "",
          notes: result.session?.notes ?? "",
          courseId: result.session?.courseId ?? "",
          quizId: result.session?.quizId ?? "",
          lessonIds: result.session?.lessonIds ?? [],
        });
        setAttendance(
          Object.fromEntries(
            result.students.map((student) => [
              student.id,
              student.attendanceStatus ?? "",
            ]),
          ),
        );
        setActivityNote(result.session?.notes ?? "");
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : t("failedToLoadThisClass"),
        );
      } finally {
        setLoading(false);
      }
    },
    [classId, token],
  );

  useEffect(() => {
    void load(date);
  }, [date, load]);

  const scheduleDays = data?.classroom.scheduleDays ?? [];

  const shiftDate = (direction: number) => {
    setNotice(null);
    setDate(nextScheduled(date, direction, scheduleDays));
  };

  const changeDate = (value: string) => {
    if (!value) return;
    setNotice(null);
    setDate(forwardScheduled(value, scheduleDays));
  };

  const saveSession = async (overrides?: Partial<Draft>): Promise<boolean> => {
    if (!token) return false;
    const payload: Draft = { ...draft, ...overrides };
    setSavingSession(true);
    setError(null);
    setNotice(null);
    try {
      await classSessionsApi.save(token, {
        classId,
        date,
        topic: payload.topic.trim() || "Class activity",
        notes: payload.notes.trim() || null,
        courseId: payload.courseId || null,
        quizId: payload.quizId || null,
        lessonIds: payload.lessonIds,
      });
      setNotice(t("dailyActivitySaved"));
      await load(date);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to save the activity.",
      );
      return false;
    } finally {
      setSavingSession(false);
    }
  };

  const deleteSession = async () => {
    if (!token || !data?.session) return;
    setDeletingSession(true);
    setError(null);
    setNotice(null);
    try {
      await classSessionsApi.remove(token, data.session.id);
      setConfirmDeleteSession(false);
      setNotice(t("dailyActivityDeleted"));
      await load(date);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Failed to delete the daily activity.",
      );
    } finally {
      setDeletingSession(false);
    }
  };

  const focusActivityForm = () => {
    document
      .getElementById("daily-activity")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      document.getElementById("session-topic")?.focus();
    }, 300);
  };

  const saveAttendance = async () => {
    if (!token || !data) return;
    if (date !== todayISO()) {
      setError(t("teachersOnlyToday"));
      return;
    }
    const records = data.students.flatMap((student) => {
      const status = attendance[student.id];
      return status ? [{ studentId: student.id, status }] : [];
    });
    if (records.length === 0) {
      setNotice(t("markAtLeastOneStudentBefore"));
      return;
    }
    setSavingAttendance(true);
    setError(null);
    setNotice(null);
    try {
      await attendanceApi.bulk(token, {
        classId,
        date,
        records,
        activityNote: activityNote.trim() || undefined,
      });
      setNotice(t("attendanceSaved", { count: records.length }));
      await load(date);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("failedToSaveAttendance"),
      );
    } finally {
      setSavingAttendance(false);
    }
  };

  const markAll = (status: string) => {
    if (!data) return;
    setAttendance(
      Object.fromEntries(data.students.map((student) => [student.id, status])),
    );
  };

  const toggleCourse = async (course: ClassDayCourse) => {
    if (!token) return;
    const attach = course.classId !== classId;
    setBusyCourseId(course.id);
    setError(null);
    setNotice(null);
    try {
      await classesApi.setCourse(token, classId, course.id, attach);
      setNotice(
        attach
          ? t("courseAttached", { course: course.title })
          : t("courseDetached", { course: course.title }),
      );
      await load(date);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("failedToUpdateCourse"),
      );
    } finally {
      setBusyCourseId(null);
    }
  };

  const createExam = async () => {
    if (!token || !exam.title.trim() || !exam.courseId) return;
    setError(null);
    setNotice(null);
    try {
      const created = (await quizzesApi.create(token, {
        courseId: exam.courseId,
        title: exam.title.trim(),
        kind: "EXAM",
        status: "DRAFT",
        dueDate: exam.dueDate || undefined,
      })) as { id: string };
      setCreatedQuizId(created.id);
      setExam({ title: "", courseId: "", dueDate: "" });
      const attached = await saveSession({ quizId: created.id });
      setNotice(
        attached ? t("examCreatedAndAttached") : t("examCreatedNotAttached"),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("failedToCreateExam"),
      );
    }
  };

  const groupedLessons = useMemo(() => {
    const term = lessonSearch.trim().toLowerCase();
    const groups = new Map<string, ClassDay["lessons"]>();
    for (const lesson of data?.lessons ?? []) {
      if (term && !lesson.title.toLowerCase().includes(term)) continue;
      const list = groups.get(lesson.courseTitle) ?? [];
      list.push(lesson);
      groups.set(lesson.courseTitle, list);
    }
    return Array.from(groups.entries());
  }, [data?.lessons, lessonSearch]);

  const attachedCourses = (data?.courses ?? []).filter(
    (course) => course.classId === classId,
  );
  const courseTitles = new Map(
    (data?.courses ?? []).map((course) => [course.id, course.title]),
  );
  const weekdayLabel = parseISO(date).toLocaleDateString("en-GB", {
    weekday: "long",
  });
  const longDate = parseISO(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const isToday = date === todayISO();

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("classWorkspace")}
      subtitle={t("planTheDayTakeAttendanceAnd")}
      actions={
        <Link
          href="/teacher/classes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >{t("backToClasses")}</Link>
      }
    >
      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          {notice}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
        </div>
      ) : !data ? (
        <SectionCard title={t("classUnavailable")} description={t("weCouldNotLoadThisClass")}>
          <p className="text-sm text-mute">{t("checkThatYouAreAssignedTo")}</p>
        </SectionCard>
      ) : (
        <>
          <article className="panel rounded-2xl p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-mute">
                  Hello Mr/Mrs {user?.name ?? t("teacher")}
                </p>
                <h2 className="mt-1 text-2xl font-black leading-tight sm:text-3xl">
                  Welcome to your Class {data.classroom.name}
                </h2>
                <p className="mt-3 text-xl font-semibold sm:text-2xl">
                  {isToday ? "Today is" : "Showing"}{" "}
                  <span className="font-black">{weekdayLabel}</span>
                </p>
                <p className="mt-0.5 text-sm font-semibold text-mute">
                  {longDate}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  className="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-alt"
                >{t("previousDay")}</button>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => changeDate(event.target.value)}
                  className="rounded-xl border border-line bg-bg px-3 py-2 text-xs font-semibold outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  className="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-alt"
                >{t("nextDay")}</button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs font-semibold text-mute">
              <span>{data.attendanceSummary.present} present</span>
              <span>{data.attendanceSummary.absent} absent</span>
              <span>{data.attendanceSummary.unrecorded} unmarked</span>
              <Badge tone={data.session ? "green" : "neutral"}>
                {data.session ? "Activity saved" : "No activity yet"}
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
                {t(item.labelKey)}
              </button>
            ))}
          </div>

          {tab === "board" ? (
            <ClassBoard classId={classId} canEdit />
          ) : null}

          {tab === "activity" ? (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <SectionCard
                id="daily-activity"
                title={t("dailyActivity")}
                description={t("whatHappenedIn", {
                  class: data.classroom.name,
                  date: prettyDate(date),
                })}
              >
                <div className="space-y-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">{t("topic")}</span>
                    <input
                      id="session-topic"
                      value={draft.topic}
                      onChange={(event) =>
                        setDraft({ ...draft, topic: event.target.value })
                      }
                      placeholder={t("eGFractionsAddingAndSimplifying")}
                      className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">{t("notesWhatWasCovered")}</span>
                    <textarea
                      value={draft.notes}
                      onChange={(event) =>
                        setDraft({ ...draft, notes: event.target.value })
                      }
                      rows={4}
                      placeholder={t("summaryHomeworkReminders")}
                      className="w-full resize-y rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold">{t("course")}</span>
                      <select
                        value={draft.courseId}
                        onChange={(event) =>
                          setDraft({ ...draft, courseId: event.target.value })
                        }
                        className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                      >
                        <option value="">{t("noCourse")}</option>
                        {data.courses.map((course) => (
                          <option key={course.id} value={course.id}>
                            {course.title}
                            {course.classId === classId ? " ✓" : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold">{t("quizExam")}</span>
                      <select
                        value={draft.quizId}
                        onChange={(event) =>
                          setDraft({ ...draft, quizId: event.target.value })
                        }
                        className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                      >
                        <option value="">{t("noQuiz")}</option>
                        {data.quizzes.map((quiz) => (
                          <option key={quiz.id} value={quiz.id}>
                            {quiz.kind === "EXAM" ? "Exam · " : ""}
                            {quiz.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void saveSession()}
                      disabled={savingSession}
                      className="btn btn-p px-4 py-2.5 text-sm disabled:opacity-60"
                    >
                      {savingSession ? "Saving…" : "Save daily activity"}
                    </button>
                    <span className="text-[11px] text-mute">
                      {draft.lessonIds.length} material
                      {draft.lessonIds.length === 1 ? "" : "s"} attached ·{" "}
                      {data.session ? "Editing saved activity" : "New activity"}
                    </span>
                  </div>
                </div>
              </SectionCard>

              <div className="space-y-5">
                <SectionCard
                  title={t("materials")}
                  description={t("pickMaterialsFromYourCoursesTo")}
                >
                  <input
                    value={lessonSearch}
                    onChange={(event) => setLessonSearch(event.target.value)}
                    placeholder={t("searchMaterials")}
                    className="mb-3 w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                  />
                  {groupedLessons.length === 0 ? (
                    <p className="py-4 text-center text-xs text-mute">
                      No materials yet. Add lessons in{" "}
                      <Link href="/teacher/courses" className="font-bold text-brand">{t("myCourses")}</Link>
                      .
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                      {groupedLessons.map(([courseTitle, lessons]) => (
                        <div key={courseTitle}>
                          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-mute">
                            {courseTitle}
                          </p>
                          <ul className="space-y-1">
                            {lessons.map((lesson) => {
                              const checked = draft.lessonIds.includes(lesson.id);
                              return (
                                <li key={lesson.id}>
                                  <label
                                    className={cx(
                                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs",
                                      checked
                                        ? "border-brand/40 bg-brand/5"
                                        : "border-line hover:bg-alt/60",
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setDraft({
                                          ...draft,
                                          lessonIds: checked
                                            ? draft.lessonIds.filter(
                                                (id) => id !== lesson.id,
                                              )
                                            : [...draft.lessonIds, lesson.id],
                                        })
                                      }
                                      className="h-3.5 w-3.5 accent-[var(--brand)]"
                                    />
                                    <span className="min-w-0 flex-1 truncate font-semibold">
                                      {lesson.title}
                                    </span>
                                    <Badge tone="neutral">{lesson.type}</Badge>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void saveSession()}
                    disabled={savingSession}
                    className="btn btn-p mt-3 w-full px-4 py-2.5 text-sm disabled:opacity-60"
                  >
                    {savingSession ? "Saving…" : "Save materials"}
                  </button>
                </SectionCard>

                <SectionCard
                  title={t("recentActivity")}
                  description={t("jumpToAPreviousClassDay")}
                  bodyClassName="p-0"
                >
                  {data.recentSessions.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-mute">{t("noActivityRecordedForThisClass")}</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {data.recentSessions.map((session) => (
                        <li key={session.id}>
                          <button
                            type="button"
                            onClick={() => changeDate(session.date.slice(0, 10))}
                            className={cx(
                              "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-alt/60",
                              session.date.slice(0, 10) === date && "bg-brand/5",
                            )}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-bold">
                                {session.topic}
                              </span>
                              <span className="text-[11px] text-mute">
                                {prettyDate(session.date.slice(0, 10))}
                              </span>
                            </span>
                            <span className="shrink-0 text-[11px] text-mute">
                              {session.lessons.length} material
                              {session.lessons.length === 1 ? "" : "s"}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>
              </div>
            </div>
          ) : null}

          {tab === "attendance" ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <StatCard
                  stat={{
                    label: t("present"),
                    value: String(data.attendanceSummary.present),
                    caption: t("ofTotalStudents", {
                      total: data.attendanceSummary.total,
                    }),
                    icon: "ok",
                    tone: "green",
                  }}
                />
                <StatCard
                  stat={{
                    label: t("sick"),
                    value: String(data.attendanceSummary.sick),
                    caption: t("markedSick"),
                    icon: "calendar",
                    tone: "sun",
                  }}
                />
                <StatCard
                  stat={{
                    label: t("excused"),
                    value: String(data.attendanceSummary.excused),
                    caption: t("markedExcused"),
                    icon: "file",
                    tone: "violet",
                  }}
                />
                <StatCard
                  stat={{
                    label: t("absent"),
                    value: String(data.attendanceSummary.absent),
                    caption: t("markedAbsent"),
                    icon: "users",
                    tone: "red",
                  }}
                />
                <StatCard
                  stat={{
                    label: t("notMarked"),
                    value: String(data.attendanceSummary.unrecorded),
                    caption: t("waitingForAttendance"),
                    icon: "file",
                    tone: "violet",
                  }}
                />
              </div>

              {!isToday ? (
                <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  {t("teachersOnlyToday")}
                </div>
              ) : null}
              <SectionCard
                title={t("attendance")}
                description={t("studentsJoinHint", { date: prettyDate(date) })}
              >
                {data.students.length === 0 ? (
                  <p className="py-6 text-center text-xs text-mute">{t("noStudentsAreAssignedToThis")}</p>
                ) : (
                  <TableShell minWidth={720}>
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                        <th className="px-3 py-2 font-bold">{t("student")}</th>
                        <th className="px-3 py-2 font-bold">{t("lastSignIn")}</th>
                        <th className="px-3 py-2 font-bold">{t("attendance")}</th>
                        <th className="px-3 py-2 text-right font-bold">{t("mark")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.students.map((student) => (
                        <tr key={student.id}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-3">
                              <StudentAvatar name={student.name} avatarUrl={student.avatarUrl} />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold">{student.name}</p>
                                <p className="text-[11px] text-mute">
                                  {student.studentCode ?? student.email}
                                </p>
                                {student.email ? (
                                  <CopyEmailButton email={student.email} />
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-mute">
                            {lastSeen(student.lastLoginAt, t)}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge tone={attendanceTone(attendance[student.id] ?? null)}>
                              {attendanceLabel(attendance[student.id] ?? null, t)}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-1">
                              {ATTENDANCE_OPTIONS.map((option) => {
                                const selected =
                                  attendance[student.id] === option.value;
                                return (
                                  <button
                                    key={option.value}
                                    type="button"
                                    disabled={!isToday}
                                    aria-pressed={selected}
                                    onClick={() =>
                                      setAttendance({
                                        ...attendance,
                                        [student.id]: option.value,
                                      })
                                    }
                                    className={cx(
                                      "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold disabled:opacity-50",
                                      selected
                                        ? "border-transparent bg-brand text-white"
                                        : "border-line hover:bg-alt",
                                    )}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={cx(
                                        "flex h-3.5 w-3.5 items-center justify-center rounded-sm border text-[9px] leading-none",
                                        selected
                                          ? "border-white bg-white text-brand"
                                          : "border-current bg-transparent text-transparent",
                                      )}
                                    >
                                      ✓
                                    </span>
                                    {t(option.labelKey)}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableShell>
                )}

                <div className="mt-5 border-t border-line pt-4">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">
                      {t("activityNoteTitle")}
                    </span>
                    <textarea
                      value={activityNote}
                      disabled={!isToday}
                      onChange={(event) => setActivityNote(event.target.value)}
                      rows={3}
                      maxLength={1000}
                      placeholder={t("activityNotePlaceholder")}
                      className="w-full resize-y rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand disabled:opacity-60"
                    />
                  </label>
                  <p className="mt-1.5 text-[11px] text-mute">
                    {t("activityNoteHint")}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => markAll("PRESENT")}
                      disabled={!isToday}
                      className="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-alt disabled:opacity-50"
                    >{t("markAllPresent")}</button>
                    <button
                      type="button"
                      onClick={() => void saveAttendance()}
                      disabled={savingAttendance || !isToday}
                      className="btn btn-p px-4 py-2.5 text-sm disabled:opacity-60"
                    >
                      {savingAttendance ? "Saving…" : "Save attendance"}
                    </button>
                    <span className="text-[11px] text-mute">{t("signedInTimeComesFromEach")}</span>
                  </div>
                </div>
              </SectionCard>
            </div>
          ) : null}

          {tab === "courses" ? (
            <SectionCard
              title={t("coursesInThisClass")}
              description={t("coursesAttachedSummary", {
                attached: attachedCourses.length,
                total: data.courses.length,
                class: data.classroom.name,
              })}
            >
              <ul className="divide-y divide-line">
                {data.courses.map((course) => {
                  const attached = course.classId === classId;
                  return (
                    <li
                      key={course.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold">
                            {course.title}
                          </p>
                          <Badge tone={course.status === "PUBLISHED" ? "green" : "sun"}>
                            {course.status === "PUBLISHED" ? "Published" : "Draft"}
                          </Badge>
                          {attached ? <Badge tone="brand">{t("thisClass")}</Badge> : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-mute">
                          {course.lessonCount} material
                          {course.lessonCount === 1 ? "" : "s"}
                          {course.classId && !attached
                            ? ` · currently in ${course.className ?? "another class"}`
                            : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleCourse(course)}
                        disabled={busyCourseId === course.id}
                        className={cx(
                          "rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-50",
                          attached
                            ? "border-red-500/30 text-red-600 hover:bg-red-500/5 dark:text-red-400"
                            : "border-line hover:bg-alt",
                        )}
                      >
                        {busyCourseId === course.id
                          ? t("saving")
                          : attached
                            ? t("detachFromClass")
                            : t("attachToClass")}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-mute">
                Need another course?{" "}
                <Link href="/teacher/courses" className="font-bold text-brand">{t("createOrEditItInMy")}</Link>
                .
              </p>
            </SectionCard>
          ) : null}

          {tab === "quizzes" ? (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <SectionCard
                title={t("createAnExam")}
                description={t("theExamIsAttachedToThis")}
              >
                <div className="space-y-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">{t("title")}</span>
                    <input
                      value={exam.title}
                      onChange={(event) =>
                        setExam({ ...exam, title: event.target.value })
                      }
                      placeholder={t("eGMidSemesterExam")}
                      className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">{t("course")}</span>
                    <select
                      value={exam.courseId}
                      onChange={(event) =>
                        setExam({ ...exam, courseId: event.target.value })
                      }
                      className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                    >
                      <option value="">{t("chooseACourse")}</option>
                      {data.courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold">{t("dueDate")}</span>
                    <input
                      type="date"
                      value={exam.dueDate}
                      onChange={(event) =>
                        setExam({ ...exam, dueDate: event.target.value })
                      }
                      className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void createExam()}
                    disabled={!exam.title.trim() || !exam.courseId}
                    className="btn btn-p w-full px-4 py-2.5 text-sm disabled:opacity-60"
                  >{t("createExam")}</button>
                  {createdQuizId ? (
                    <Link
                      href={`/teacher/quizzes/${createdQuizId}`}
                      className="block rounded-xl border border-brand/30 bg-brand/5 px-3 py-2 text-xs font-bold text-brand"
                    >{t("openTheExamBuilderToAdd")}</Link>
                  ) : null}
                  <p className="text-[11px] text-mute">
                    Looking for a regular quiz? Use{" "}
                    <Link href="/teacher/quizzes" className="font-bold text-brand">{t("quizzesAssignments")}</Link>
                    .
                  </p>
                </div>
              </SectionCard>

              <SectionCard
                title={t("yourQuizzesExams")}
                description={t("attachQuizHint", { date: prettyDate(date) })}
                bodyClassName="p-0"
              >
                {data.quizzes.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-mute">{t("noQuizzesOrExamsYet")}</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.quizzes.map((quiz: ClassDayQuiz) => (
                      <li
                        key={quiz.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/teacher/quizzes/${quiz.id}`}
                              className="truncate text-sm font-bold hover:text-brand"
                            >
                              {quiz.title}
                            </Link>
                            <Badge tone={quiz.kind === "EXAM" ? "red" : "violet"}>
                              {quiz.kind === "EXAM" ? "Exam" : t("quiz")}
                            </Badge>
                            <Badge tone={quiz.status === "PUBLISHED" ? "green" : "sun"}>
                              {quiz.status === "PUBLISHED" ? "Published" : "Draft"}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-[11px] text-mute">
                            {courseTitles.get(quiz.courseId) ?? quiz.courseTitle} ·{" "}
                            {quiz.questionCount} question
                            {quiz.questionCount === 1 ? "" : "s"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void saveSession({ quizId: quiz.id })}
                          disabled={savingSession}
                          className="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-alt disabled:opacity-50"
                        >
                          {draft.quizId === quiz.id ? "Attached" : "Use today"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
            </div>
          ) : null}

          {tab === "activity" && data.session ? (
            <SectionCard
              title={t("savedForThisDay")}
              description={`${data.session.topic} · ${prettyDate(date)}`}
              action={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={focusActivityForm}
                    className="btn btn-o px-3 py-1.5 text-xs"
                  >{t("edit")}</button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSession(true)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-alt dark:text-red-400"
                  >{t("delete")}</button>
                </div>
              }
            >
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("course")}</p>
                  <p className="mt-1 text-sm font-semibold">
                    {data.session.courseTitle ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("quizExam")}</p>
                  {data.session.quizId ? (
                    <Link
                      href={`/teacher/quizzes/${data.session.quizId}`}
                      className="mt-1 block text-sm font-semibold text-brand"
                    >
                      {data.session.quizKind === "EXAM" ? "Exam · " : ""}
                      {data.session.quizTitle}
                    </Link>
                  ) : (
                    <p className="mt-1 text-sm font-semibold">—</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("materials")}</p>
                  <p className="mt-1 text-sm font-semibold">
                    {data.session.lessons.length} attached
                  </p>
                </div>
              </div>
              {data.session.notes ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-mute">
                  {data.session.notes}
                </p>
              ) : null}
              {data.session.lessons.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {data.session.lessons.map((lesson) => (
                    <li
                      key={lesson.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">{lesson.title}</span>
                      {(() => {
                        const href = safeExternalUrl(
                          lesson.url ?? lesson.embedUrl,
                        );
                        return href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-brand"
                          >{t("open")}</a>
                        ) : (
                          <span className="text-mute">{lesson.type}</span>
                        );
                      })()}
                    </li>
                  ))}
                </ul>
              ) : null}
            </SectionCard>
          ) : null}
        </>
      )}
      <ConfirmModal
        open={confirmDeleteSession}
        variant="danger"
        title={t("deleteSavedActivity")}
        description={t("deleteActivityWarning", { date: prettyDate(date) })}
        confirmLabel={t("deleteActivity")}
        loading={deletingSession}
        onClose={() => {
          if (!deletingSession) setConfirmDeleteSession(false);
        }}
        onConfirm={deleteSession}
      />
    </RoleDashboardPage>
  );
}
