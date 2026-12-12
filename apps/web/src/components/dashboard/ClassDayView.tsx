"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { classesApi, type ClassDay } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { safeExternalUrl } from "@/lib/safe-url";

import { TableShell } from "./PageKit";
import { Badge, SectionCard, StatCard, cx } from "./Primitives";
import { ClassBoard } from "./ClassBoard";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

const WEEKDAYS = [
  "",
  "dayMon",
  "dayTue",
  "dayWed",
  "dayThu",
  "dayFri",
  "daySat",
  "daySun",
];
const ATTENDANCE_LABEL: Record<string, string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
};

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

function statusTone(status: string | null): "green" | "sun" | "red" | "neutral" {
  if (status === "PRESENT") return "green";
  if (status === "LATE") return "sun";
  if (status === "ABSENT") return "red";
  return "neutral";
}

function lastSeen(t: (key: string) => string, value: string | null): string {
  if (!value) return t("neverSignedIn");
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type ClassDayViewProps = {
  role: "STUDENT" | "ADMIN";
  classId?: string;
  backHref: string;
  backLabel: string;
};

export function ClassDayView({
  role,
  classId,
  backHref,
  backLabel,
}: ClassDayViewProps) {
  const t = useTranslations("dashboard.classDayView");
  const { accessToken: token, user } = useAuth();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState<ClassDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resolvedClassId = classId ?? user?.classId ?? "";

  const load = useCallback(
    async (day: string) => {
      if (!token || !resolvedClassId) return;
      setLoading(true);
      setError(null);
      try {
        const result = await classesApi.day(token, resolvedClassId, day);
        const schedule = result.classroom.scheduleDays ?? [];
        if (
          schedule.length > 0 &&
          !schedule.includes(weekdayNumber(result.date))
        ) {
          setDate(forwardScheduled(result.date, schedule));
          return;
        }
        setData(result);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : t("failedToLoadThisClass"),
        );
      } finally {
        setLoading(false);
      }
    },
    [resolvedClassId, token],
  );

  useEffect(() => {
    void load(date);
  }, [date, load]);

  const scheduleDays = data?.classroom.scheduleDays ?? [];

  const shiftDate = (direction: number) => {
    setDate(nextScheduled(date, direction, scheduleDays));
  };

  const changeDate = (value: string) => {
    if (!value) return;
    setDate(forwardScheduled(value, scheduleDays));
  };

  const quizHref = (id: string) =>
    role === "STUDENT" ? `/student/quizzes/${id}` : `/app/quizzes/${id}`;

  return (
    <RoleDashboardPage
      role={role}
      title={role === "STUDENT" ? "Class activity" : t("classDailyReport")}
      subtitle={
        role === "STUDENT"
          ? t("seeWhatYourClassDidEach")
          : t("reviewDailyActivityAttendanceAndMaterials")
      }
      actions={
        <Link
          href={backHref}
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          {backLabel}
        </Link>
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

      {loading && !data ? (
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/10" />
        </div>
      ) : !data ? (
        <SectionCard
          title={t("noClassActivity")}
          description={
            role === "STUDENT"
              ? t("youAreNotAssignedToA")
              : t("thisClassCouldNotBeLoaded")
          }
        >
          <p className="text-sm text-mute">{t("askYourSchoolAdminToAssign")}</p>
        </SectionCard>
      ) : (
        <>
          <article className="panel rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold">{data.classroom.name}</h2>
                  <Badge tone={data.classroom.isActive ? "green" : "neutral"}>
                    {data.classroom.isActive ? t("active") : "Inactive"}
                  </Badge>
                  {data.classroom.homeroomTeacherName ? (
                    <Badge tone="brand">
                      Homeroom {data.classroom.homeroomTeacherName}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-mute">
                  Code {data.classroom.code} · {data.classroom.studentCount}{" "}
                  students
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-mute">{t("classDays")}</span>
                  {scheduleDays.length === 0 ? (
                    <Badge tone="neutral">{t("everyDay")}</Badge>
                  ) : (
                    scheduleDays
                      .slice()
                      .sort((a, b) => a - b)
                      .map((day) => (
                        <Badge key={day} tone="violet">
                          {t(WEEKDAYS[day] ?? "")}
                        </Badge>
                      ))
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  className="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-alt"
                >{t("previous")}</button>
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
                >{t("next")}</button>
              </div>
            </div>
            <p className="mt-3 text-xs font-semibold text-mute">
              {prettyDate(date)}
            </p>
          </article>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
                label: t("late"),
                value: String(data.attendanceSummary.late),
                caption: t("arrivedLate"),
                icon: "calendar",
                tone: "sun",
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
                caption: t("noRecordYet"),
                icon: "file",
                tone: "violet",
              }}
            />
          </div>

          {role === "STUDENT" ? (
            <SectionCard
              title={t("yourAttendance")}
              description={prettyDate(date)}
            >
              <div className="flex flex-wrap items-center gap-3">
                <Badge tone={statusTone(data.myAttendance?.status ?? null)}>
                  {data.myAttendance
                    ? (ATTENDANCE_LABEL[data.myAttendance.status] ??
                      data.myAttendance.status)
                    : t("notMarkedYet")}
                </Badge>
                <span className="text-xs text-mute">
                  {data.myAttendance
                    ? t("yourTeacherSavedThisRecord")
                    : t("yourTeacherHasNotRecordedYour")}
                </span>
              </div>
            </SectionCard>
          ) : null}

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <SectionCard
              title={t("dailyActivity")}
              description={
                data.classroom.name + " · " + prettyDate(date)
              }
            >
              {!data.session ? (
                <p className="py-6 text-center text-sm text-mute">{t("noActivityHasBeenRecordedFor")}</p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("topic")}</p>
                    <p className="mt-1 text-base font-bold">
                      {data.session.topic}
                    </p>
                  </div>
                  {data.session.notes ? (
                    <p className="whitespace-pre-wrap text-sm leading-6 text-mute">
                      {data.session.notes}
                    </p>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-line px-3 py-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("course")}</p>
                      <p className="mt-1 text-sm font-semibold">
                        {data.session.courseTitle ?? "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-line px-3 py-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("quizExam")}</p>
                      {data.session.quizId ? (
                        <Link
                          href={quizHref(data.session.quizId)}
                          className="mt-1 block text-sm font-semibold text-brand"
                        >
                          {data.session.quizKind === "EXAM" ? "Exam · " : ""}
                          {data.session.quizTitle}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm font-semibold">—</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-mute">{t("materials")}</p>
                    {data.session.lessons.length === 0 ? (
                      <p className="mt-1 text-xs text-mute">{t("noMaterialsAttachedToThisDay")}</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {data.session.lessons.map((lesson) => (
                          <li
                            key={lesson.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-xs"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">
                                {lesson.title}
                              </span>
                              <span className="text-[11px] text-mute">
                                {lesson.courseTitle} · {lesson.type}
                              </span>
                            </span>
                            {(() => {
                              const href = safeExternalUrl(
                                lesson.url ?? lesson.embedUrl,
                              );
                              return href ? (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="shrink-0 font-bold text-brand"
                                >{t("open")}</a>
                              ) : null;
                            })()}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title={t("previousClassDays")}
              description={t("openAnEarlierDayToReview")}
              bodyClassName="p-0"
            >
              {data.recentSessions.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-mute">{t("noActivityRecordedYet")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.recentSessions.map((session) => (
                    <li key={session.id}>
                      <button
                        type="button"
                        onClick={() => changeDate(session.date.slice(0, 10))}
                        className={cx(
                          "flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-alt/60",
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

          <ClassBoard classId={resolvedClassId} canEdit={false} />

          {role === "ADMIN" ? (
            <SectionCard
              title={t("studentsAttendance")}
              description={t("lastSignInHint", { date: prettyDate(date) })}
            >
              {data.students.length === 0 ? (
                <p className="py-6 text-center text-xs text-mute">{t("noStudentsInThisClassYet")}</p>
              ) : (
                <TableShell minWidth={680}>
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                      <th className="px-3 py-2 font-bold">{t("student")}</th>
                      <th className="px-3 py-2 font-bold">{t("lastSignIn")}</th>
                      <th className="px-3 py-2 font-bold">{t("attendance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.students.map((student) => (
                      <tr key={student.id}>
                        <td className="px-3 py-2.5">
                          <p className="text-sm font-semibold">{student.name}</p>
                          <p className="text-[11px] text-mute">
                            {student.studentCode ?? student.email}
                          </p>
                          {student.email ? (
                            <CopyEmailButton email={student.email} />
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-mute">
                          {lastSeen(t, student.lastLoginAt)}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            tone={statusTone(student.attendanceStatus)}
                          >
                            {student.attendanceStatus
                              ? (ATTENDANCE_LABEL[student.attendanceStatus] ??
                                student.attendanceStatus)
                              : "Not marked"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableShell>
              )}
            </SectionCard>
          ) : null}
        </>
      )}
    </RoleDashboardPage>
  );
}
