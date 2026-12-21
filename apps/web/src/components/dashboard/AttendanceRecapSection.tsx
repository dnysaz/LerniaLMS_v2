"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import {
  attendanceApi,
  type AttendanceRecap,
  type AttendanceRecapClass,
  type AttendanceRecapTeacher,
  type AttendanceStatus,
} from "@/lib/api";
import type { ReportData } from "@/lib/reportExport";

import { FormModal } from "@/components/ui/FormModal";
import { ActionButton, EmptyHint, FormField, FormSelect, TableShell } from "./PageKit";
import { Badge, SectionCard } from "./Primitives";
import { ReportDownloadModal } from "./ReportDownloadModal";

type ChipTone = "green" | "sun" | "violet" | "red" | "neutral";
type FocusStatus = AttendanceStatus | "UNRECORDED" | "ALL";

type DayAggregate = {
  date: string;
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  total: number;
  teachers: AttendanceRecapTeacher[];
};

type Props = {
  token: string | null;
  classes: Array<{ id: string; name: string; code?: string }>;
  classId: string;
  onClassIdChange: (classId: string) => void;
  refreshKey: number;
};

const CHIP_CLASS: Record<ChipTone, string> = {
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  sun: "bg-sun/10 text-sun",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  red: "bg-red-500/10 text-red-600 dark:text-red-400",
  neutral: "bg-alt text-mute",
};

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDate(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function nextMonthKey(monthKey: string): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const date = new Date(Date.UTC(year, month, 1));
  return date.toISOString().slice(0, 7);
}

function monthKeysBetween(from: string, to: string): string[] {
  if (!from || !to || from > to) return [];
  const keys: string[] = [];
  let cursor = `${from.slice(0, 7)}-01`;
  const last = `${to.slice(0, 7)}-01`;
  while (cursor <= last && keys.length < 120) {
    keys.push(cursor);
    cursor = nextMonthKey(cursor);
  }
  return keys;
}

function daysInMonth(monthKey: string): number {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function mondayOffset(monthKey: string): number {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  return (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
}

function statusTone(status?: FocusStatus | string | null): ChipTone {
  switch (status) {
    case "PRESENT":
      return "green";
    case "SICK":
      return "sun";
    case "EXCUSED":
      return "violet";
    case "ABSENT":
      return "red";
    default:
      return "neutral";
  }
}

export function AttendanceRecapSection({
  token,
  classes,
  classId,
  onClassIdChange,
  refreshKey,
}: Props) {
  const t = useTranslations("dashboard.attendanceRecap");
  const locale = useLocale();
  const [from, setFrom] = useState(() => shiftDate(toDateInputValue(new Date()), -29));
  const [to, setTo] = useState(() => toDateInputValue(new Date()));
  const [recap, setRecap] = useState<AttendanceRecap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [detail, setDetail] = useState<{ date: string; status: FocusStatus } | null>(
    null,
  );

  useEffect(() => {
    if (!token || from > to) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    attendanceApi
      .recap(token, { classId: classId || undefined, from, to })
      .then((res) => {
        if (!cancelled) setRecap(res);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setRecap(null);
        setError(e instanceof Error ? e.message : t("failedToLoad"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, classId, from, to, refreshKey, t]);

  const formatFullDate = useMemo(
    () => (value: string) =>
      new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${value}T00:00:00.000Z`)),
    [locale],
  );

  const formatMonth = useMemo(
    () => (value: string) =>
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${value}-01T00:00:00.000Z`)),
    [locale],
  );

  const aggregates = useMemo(() => {
    const map = new Map<string, DayAggregate>();
    for (const classroom of recap?.classes ?? []) {
      for (const day of classroom.days) {
        const current =
          map.get(day.date) ??
          {
            date: day.date,
            present: 0,
            sick: 0,
            excused: 0,
            absent: 0,
            unrecorded: 0,
            total: 0,
            teachers: [],
          };
        current.present += day.present;
        current.sick += day.sick;
        current.excused += day.excused;
        current.absent += day.absent;
        current.unrecorded += day.unrecorded;
        current.total += day.total;
        current.teachers.push(...day.teachers);
        map.set(day.date, current);
      }
    }
    return map;
  }, [recap]);

  const months = useMemo(() => monthKeysBetween(from, to), [from, to]);

  function statusText(status?: FocusStatus | string | null): string {
    switch (status) {
      case "PRESENT":
        return t("statusPresent");
      case "SICK":
        return t("statusSick");
      case "EXCUSED":
        return t("statusExcused");
      case "ABSENT":
        return t("statusAbsent");
      case "UNRECORDED":
        return t("statusUnrecorded");
      default:
        return t("allStatuses");
    }
  }

  function statusShort(status?: FocusStatus | string | null): string {
    switch (status) {
      case "PRESENT":
        return t("shortPresent");
      case "SICK":
        return t("shortSick");
      case "EXCUSED":
        return t("shortExcused");
      case "ABSENT":
        return t("shortAbsent");
      default:
        return t("shortUnrecorded");
    }
  }

  function teacherText(names: string[]): string {
    return names.length ? names.join(", ") : t("noTeachers");
  }

  function dayCounts(day: DayAggregate) {
    return [
      { status: "PRESENT" as const, value: day.present },
      { status: "SICK" as const, value: day.sick },
      { status: "EXCUSED" as const, value: day.excused },
      { status: "ABSENT" as const, value: day.absent },
      { status: "UNRECORDED" as const, value: day.unrecorded },
    ];
  }

  function downloadRange() {
    if (!recap) return;
    const rows: Array<Array<string | number>> = [];
    for (const classroom of recap.classes) {
      for (const day of classroom.days) {
        rows.push([
          t("exportDaily"),
          classroom.name,
          formatFullDate(day.date),
          day.present,
          day.sick,
          day.excused,
          day.absent,
          day.unrecorded,
          "",
          "",
          teacherText(day.teachers.map((teacher) => teacher.name)),
        ]);
      }
      for (const student of classroom.students) {
        for (const day of classroom.days) {
          rows.push([
            t("exportDetail"),
            classroom.name,
            `${student.name} · ${formatFullDate(day.date)}`,
            "",
            "",
            "",
            "",
            "",
            "",
            statusText(student.statuses[day.date] ?? "UNRECORDED"),
            "",
          ]);
        }
      }
    }

    const studentCount = recap.classes.reduce(
      (sum, classroom) => sum + classroom.students.length,
      0,
    );
    const teacherCount = recap.classes.reduce(
      (sum, classroom) =>
        sum +
        classroom.days.reduce((count, day) => count + day.teachers.length, 0),
      0,
    );
    setReport({
      title: t("exportTitle", {
        from: formatFullDate(recap.from),
        to: formatFullDate(recap.to),
      }),
      filename: `attendance-recap-${recap.from}-${recap.to}`,
      columns: [
        t("exportType"),
        t("exportClass"),
        t("exportName"),
        t("present"),
        t("sick"),
        t("excused"),
        t("absent"),
        t("unrecorded"),
        t("rate"),
        t("exportStatus"),
        t("exportTeachers"),
      ],
      rows,
      summaryLines: [
        [t("range"), `${formatFullDate(recap.from)} – ${formatFullDate(recap.to)}`],
        [t("classes"), String(recap.classes.length)],
        [t("students"), String(studentCount)],
        [t("recorded"), `${recap.summary.recorded}/${recap.summary.expected}`],
        [
          t("attendanceRate"),
          recap.summary.rate === null ? "—" : `${recap.summary.rate}%`,
        ],
        [t("teacherAttendance"), String(teacherCount)],
      ],
    });
    setExportOpen(true);
  }

  function downloadDay(date: string) {
    if (!recap) return;
    const rows: Array<Array<string | number>> = [];
    for (const classroom of recap.classes) {
      const day = classroom.days.find((item) => item.date === date);
      if (!day) continue;
      rows.push([
        classroom.name,
        t("exportDaily"),
        "",
        teacherText(day.teachers.map((teacher) => teacher.name)),
      ]);
      for (const student of classroom.students) {
        rows.push([
          classroom.name,
          student.name,
          student.studentCode ?? "",
          statusText(student.statuses[date] ?? "UNRECORDED"),
        ]);
      }
    }
    const aggregate = aggregates.get(date);
    setReport({
      title: t("exportDayTitle", { date: formatFullDate(date) }),
      filename: `attendance-${date}`,
      columns: [
        t("exportClass"),
        t("exportName"),
        t("student"),
        t("exportStatus"),
      ],
      rows,
      summaryLines: [
        [t("date"), formatFullDate(date)],
        [
          t("recorded"),
          aggregate
            ? `${aggregate.total - aggregate.unrecorded}/${aggregate.total}`
            : "0/0",
        ],
        [t("teacherAttendance"), String(aggregate?.teachers.length ?? 0)],
      ],
    });
    setExportOpen(true);
  }

  const detailClasses: Array<{
    classroom: AttendanceRecapClass;
    day: AttendanceRecapClass["days"][number];
  }> = detail && recap
    ? recap.classes.flatMap((classroom) => {
        const day = classroom.days.find((item) => item.date === detail.date);
        return day ? [{ classroom, day }] : [];
      })
    : [];

  const activeDetail = detail;
  const summary = recap?.summary;
  const hasRows = Boolean(recap && recap.classes.length > 0);
  const weekLabels = [
    t("weekMon"),
    t("weekTue"),
    t("weekWed"),
    t("weekThu"),
    t("weekFri"),
    t("weekSat"),
    t("weekSun"),
  ];

  return (
    <SectionCard
      title={t("title")}
      description={t("subtitle")}
      action={
        <ActionButton icon="download" disabled={!hasRows} onClick={downloadRange}>
          {t("download")}
        </ActionButton>
      }
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <FormSelect
          label={t("class")}
          options={[
            { label: t("allClasses"), value: "" },
            ...classes.map((classroom) => ({
              label: classroom.code
                ? `${classroom.name} · ${classroom.code}`
                : classroom.name,
              value: classroom.id,
            })),
          ]}
          value={classId}
          onChange={(event) => onClassIdChange(event.target.value)}
        />
        <FormField
          label={t("from")}
          type="date"
          value={from}
          max={to}
          onChange={(event) => setFrom(event.target.value)}
        />
        <FormField
          label={t("to")}
          type="date"
          value={to}
          min={from}
          max={toDateInputValue(new Date())}
          onChange={(event) => setTo(event.target.value)}
        />
        <div className="flex items-end">
          <ActionButton
            icon="refresh"
            variant="outline"
            onClick={() => {
              const today = toDateInputValue(new Date());
              setTo(today);
              setFrom(shiftDate(today, -29));
            }}
          >
            {t("last30Days")}
          </ActionButton>
        </div>
      </div>

      {from > to ? <p className="mt-4 text-sm text-red-500">{t("invalidRange")}</p> : null}
      {error ? <p className="mt-4 text-sm text-red-500">{error}</p> : null}
      {loading ? <p className="mt-4 text-sm text-mute">{t("loading")}</p> : null}

      {summary && from <= to ? (
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute">
          <span>
            <span className="font-semibold text-ink">{t("range")}:</span>{" "}
            {formatFullDate(from)} – {formatFullDate(to)}
          </span>
          <span>
            <span className="font-semibold text-ink">{t("recorded")}:</span>{" "}
            {summary.recorded}/{summary.expected}
          </span>
          <span>
            <span className="font-semibold text-ink">{t("attendanceRate")}:</span>{" "}
            {summary.rate === null ? "—" : `${summary.rate}%`}
          </span>
          <span>
            <span className="font-semibold text-ink">{t("teacherAttendance")}:</span>{" "}
            {aggregates.size
              ? Array.from(aggregates.values()).reduce(
                  (sum, day) => sum + day.teachers.length,
                  0,
                )
              : 0}
          </span>
        </div>
      ) : null}

      <div className="mt-6 space-y-8">
        {!loading && !hasRows && from <= to ? (
          <EmptyHint>{t("noData")}</EmptyHint>
        ) : (
          months.map((monthKey) => {
            const leading = mondayOffset(monthKey);
            const totalDays = daysInMonth(monthKey);
            return (
              <section key={monthKey} className="overflow-hidden rounded-2xl border border-line">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
                  <h3 className="text-base font-bold">{formatMonth(monthKey)}</h3>
                  <p className="text-xs text-mute">{t("calendarHint")}</p>
                </div>
                <div className="grid grid-cols-7 border-b border-line bg-alt/60 text-center text-[11px] font-bold uppercase tracking-wide text-mute">
                  {weekLabels.map((label, index) => (
                    <div key={index} className="px-2 py-2.5">
                      {label}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {Array.from({ length: leading }).map((_, index) => (
                    <div
                      key={`blank-${index}`}
                      className="min-h-[116px] border-b border-r border-line bg-alt/40 sm:min-h-[136px]"
                    />
                  ))}
                  {Array.from({ length: totalDays }).map((_, index) => {
                    const dayNumber = index + 1;
                    const key = `${monthKey}-${String(dayNumber).padStart(2, "0")}`;
                    const inRange = key >= from && key <= to;
                    const day = aggregates.get(key);
                    const counts = day ? dayCounts(day) : [];
                    return (
                      <div
                        key={key}
                        className={`min-h-[116px] border-b border-r border-line p-2 sm:min-h-[136px] ${
                          inRange ? "bg-surface" : "bg-alt/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-sm font-bold ${
                              inRange ? "text-ink" : "text-mute"
                            }`}
                          >
                            {dayNumber}
                          </span>
                          {inRange && day ? (
                            <button
                              type="button"
                              aria-label={t("downloadDay", { date: formatFullDate(key) })}
                              title={t("downloadDay", { date: formatFullDate(key) })}
                              onClick={() => downloadDay(key)}
                              className="grid h-7 w-7 place-items-center rounded-lg border border-line text-mute transition-colors hover:bg-alt hover:text-brand"
                            >
                              <Icon name="download" className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                        {inRange && day ? (
                          <div className="mt-2 grid grid-cols-2 gap-1">
                            {counts.map((item) => (
                              <button
                                key={item.status}
                                type="button"
                                title={statusText(item.status)}
                                onClick={() =>
                                  setDetail({ date: key, status: item.status })
                                }
                                className={`flex items-center justify-between gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold transition-opacity hover:opacity-80 ${CHIP_CLASS[statusTone(item.status)]}`}
                              >
                                <span>{statusShort(item.status)}</span>
                                <span>{item.value}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-3 text-center text-xs text-mute">—</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>

      <FormModal
        open={activeDetail !== null}
        title={
          activeDetail
            ? t("detailTitle", { date: formatFullDate(activeDetail.date) })
            : ""
        }
        description={t("detailSubtitle")}
        onClose={() => setDetail(null)}
        size="xl"
        cancelLabel={t("close")}
        extraActions={
          activeDetail ? (
            <ActionButton
              icon="download"
              variant="outline"
              onClick={() => {
                downloadDay(activeDetail.date);
                setDetail(null);
              }}
            >
              {t("download")}
            </ActionButton>
          ) : null
        }
      >
        {activeDetail ? (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setDetail({ ...activeDetail, status: "ALL" })
                }
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  activeDetail.status === "ALL"
                    ? "bg-brand text-white"
                    : "bg-alt text-mute"
                }`}
              >
                {t("allStatuses")}
              </button>
              {(aggregates.get(activeDetail.date)
                ? dayCounts(aggregates.get(activeDetail.date)!)
                : []
              ).map((item) => (
                <button
                  key={item.status}
                  type="button"
                  onClick={() =>
                    setDetail({ ...activeDetail, status: item.status })
                  }
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    activeDetail.status === item.status
                      ? CHIP_CLASS[statusTone(item.status)]
                      : "bg-alt text-mute"
                  }`}
                >
                  {statusText(item.status)} · {item.value}
                </button>
              ))}
            </div>

            {detailClasses.length === 0 ? (
              <EmptyHint>{t("noData")}</EmptyHint>
            ) : (
              detailClasses.map(({ classroom, day }) => {
                const students = classroom.students.filter((student) => {
                  if (activeDetail.status === "ALL") return true;
                  return (
                    (student.statuses[activeDetail.date] ?? "UNRECORDED") ===
                    activeDetail.status
                  );
                });
                return (
                  <div key={classroom.id} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold">
                          {classroom.name}
                          {classroom.code ? (
                            <span className="ml-2 text-xs font-normal text-mute">
                              {classroom.code}
                            </span>
                          ) : null}
                        </h3>
                        <p className="mt-1 text-xs text-mute">
                          {t("present")}: {day.present} · {t("sick")}: {day.sick} ·{" "}
                          {t("excused")}: {day.excused} · {t("absent")}: {day.absent}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {day.teachers.length ? (
                          day.teachers.map((teacher) => (
                            <Badge key={teacher.id} tone="green">
                              {teacher.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-mute">{t("noTeachers")}</span>
                        )}
                      </div>
                    </div>
                    {students.length === 0 ? (
                      <EmptyHint>{t("noStudents")}</EmptyHint>
                    ) : (
                      <TableShell minWidth={520}>
                        <thead>
                          <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                            <th className="px-4 py-3 font-bold">{t("student")}</th>
                            <th className="px-3 py-3 font-bold">{t("studentId")}</th>
                            <th className="px-4 py-3 font-bold">{t("exportStatus")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {students.map((student) => {
                            const value =
                              student.statuses[activeDetail.date] ?? "UNRECORDED";
                            return (
                              <tr key={student.id}>
                                <td className="px-4 py-2.5 font-semibold">
                                  {student.name}
                                </td>
                                <td className="px-3 py-2.5 text-mute">
                                  {student.studentCode ?? "—"}
                                </td>
                                <td className="px-4 py-2.5">
                                  <Badge tone={statusTone(value)}>
                                    {statusText(value)}
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </TableShell>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </FormModal>

      <ReportDownloadModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        report={report}
      />
    </SectionCard>
  );
}
