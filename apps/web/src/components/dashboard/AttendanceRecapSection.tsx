"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import {
  attendanceApi,
  type AttendanceRecap,
  type AttendanceStatus,
} from "@/lib/api";
import type { ReportData } from "@/lib/reportExport";

import { FormModal } from "@/components/ui/FormModal";
import { ActionButton, EmptyHint, TableShell } from "./PageKit";
import { Badge, SectionCard } from "./Primitives";
import { ReportDownloadModal } from "./ReportDownloadModal";

type ChipTone = "green" | "sun" | "violet" | "red" | "neutral";
type FocusStatus = AttendanceStatus | "UNRECORDED";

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

function monthFromKey(monthKey: string): string {
  return `${monthKey}-01`;
}

function lastDayOfMonth(monthKey: string): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function shiftMonth(monthKey: string, amount: number): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const date = new Date(Date.UTC(year, month - 1 + amount, 1));
  return date.toISOString().slice(0, 7);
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
  const today = toDateInputValue(new Date());
  const [monthKey, setMonthKey] = useState(() => today.slice(0, 7));
  const [recap, setRecap] = useState<AttendanceRecap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailDate, setDetailDate] = useState<string | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const from = monthFromKey(monthKey);
  const to = monthKey === today.slice(0, 7) ? today : lastDayOfMonth(monthKey);
  const currentMonth = today.slice(0, 7);

  useEffect(() => {
    if (!token || !classId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    attendanceApi
      .recap(token, { classId, from, to })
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

  useEffect(() => {
    setDetailDate(null);
  }, [classId, monthKey]);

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

  const classroom = recap?.classes[0] ?? null;
  const days = classroom?.days ?? [];
  const dayByDate = useMemo(
    () => new Map(days.map((day) => [day.date, day])),
    [days],
  );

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
      default:
        return t("statusUnrecorded");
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

  function openDayExport(date: string) {
    if (!classroom) return;
    const day = dayByDate.get(date);
    if (!day) return;
    const rows: Array<Array<string | number>> = [[
      t("exportClass"),
      t("exportName"),
      t("studentId"),
      t("exportStatus"),
    ]];
    for (const student of classroom.students) {
      rows.push([
        classroom.name,
        student.name,
        student.studentCode ?? "",
        statusText(student.statuses[date] ?? "UNRECORDED"),
      ]);
    }
    setReport({
      title: t("exportDayTitle", { date: formatFullDate(date) }),
      filename: `attendance-${classroom.code ?? classroom.id}-${date}`,
      columns: [
        t("exportClass"),
        t("exportName"),
        t("studentId"),
        t("exportStatus"),
      ],
      rows,
      summaryLines: [
        [t("class"), `${classroom.name}${classroom.code ? ` · ${classroom.code}` : ""}`],
        [t("date"), formatFullDate(date)],
        [t("present"), String(day.present)],
        [t("sick"), String(day.sick)],
        [t("excused"), String(day.excused)],
        [t("absent"), String(day.absent)],
        [t("unrecorded"), String(day.unrecorded)],
        [t("teacherAttendance"), teacherText(day.teachers.map((item) => item.name))],
      ],
    });
    setExportOpen(true);
  }

  function openMonthExport() {
    if (!classroom || !recap) return;
    const rows: Array<Array<string | number>> = [];
    for (const day of classroom.days) {
      for (const student of classroom.students) {
        rows.push([
          formatFullDate(day.date),
          student.name,
          student.studentCode ?? "",
          statusText(student.statuses[day.date] ?? "UNRECORDED"),
          teacherText(day.teachers.map((item) => item.name)),
        ]);
      }
    }
    setReport({
      title: t("exportMonthTitle", {
        classroom: classroom.name,
        month: formatMonth(monthKey),
      }),
      filename: `attendance-${classroom.code ?? classroom.id}-${monthKey}`,
      columns: [
        t("date"),
        t("exportName"),
        t("studentId"),
        t("exportStatus"),
        t("teacherAttendance"),
      ],
      rows,
      summaryLines: [
        [t("class"), `${classroom.name}${classroom.code ? ` · ${classroom.code}` : ""}`],
        [t("range"), `${formatFullDate(from)} – ${formatFullDate(to)}`],
        [t("recorded"), `${recap.summary.recorded}/${recap.summary.expected}`],
        [
          t("attendanceRate"),
          recap.summary.rate === null ? "—" : `${recap.summary.rate}%`,
        ],
      ],
    });
    setExportOpen(true);
  }

  const detailDay = detailDate ? dayByDate.get(detailDate) : undefined;
  const detailStudents = detailDate
    ? (classroom?.students ?? []).filter(
        (student) => (student.statuses[detailDate] ?? "UNRECORDED") !== "UNRECORDED",
      )
    : [];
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
      description={classId ? t("calendarSubtitle") : t("chooseSubtitle")}
      action={
        classId ? (
          <ActionButton
            icon="download"
            disabled={!classroom || classroom.students.length === 0}
            onClick={openMonthExport}
          >
            {t("download")}
          </ActionButton>
        ) : undefined
      }
    >
      {!classId ? (
        <div className="space-y-4">
          <h3 className="text-sm font-bold">{t("chooseClass")}</h3>
          {classes.length === 0 ? (
            <EmptyHint>{t("noClasses")}</EmptyHint>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onClassIdChange(item.id)}
                  className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:bg-alt"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                    <Icon name="school" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{item.name}</span>
                    {item.code ? (
                      <span className="mt-0.5 block text-xs text-mute">{item.code}</span>
                    ) : null}
                  </span>
                  <Icon name="arrow-right" className="h-4 w-4 shrink-0 text-mute" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t("backToClasses")}
                title={t("backToClasses")}
                onClick={() => onClassIdChange("")}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-mute transition-colors hover:bg-alt hover:text-ink"
              >
                <Icon name="arrow-right" className="h-4 w-4 rotate-180" />
              </button>
              <div>
                <h3 className="text-sm font-bold">
                  {classroom?.name ?? classes.find((item) => item.id === classId)?.name}
                </h3>
                <p className="text-xs text-mute">{t("calendarHint")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t("previousMonth")}
                onClick={() => setMonthKey((value) => shiftMonth(value, -1))}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-lg font-bold text-mute transition-colors hover:bg-alt hover:text-ink"
              >
                ‹
              </button>
              <span className="min-w-[9rem] text-center text-sm font-bold">
                {formatMonth(monthKey)}
              </span>
              <button
                type="button"
                aria-label={t("nextMonth")}
                disabled={monthKey >= currentMonth}
                onClick={() => setMonthKey((value) => shiftMonth(value, 1))}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-lg font-bold text-mute transition-colors hover:bg-alt hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                ›
              </button>
            </div>
          </div>

          {error ? <p className="text-sm text-red-500">{error}</p> : null}
          {loading ? <p className="text-sm text-mute">{t("loading")}</p> : null}

          {recap && classroom ? (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute">
              <span>
                <span className="font-semibold text-ink">{t("range")}:</span>{" "}
                {formatFullDate(from)} – {formatFullDate(to)}
              </span>
              <span>
                <span className="font-semibold text-ink">{t("recorded")}:</span>{" "}
                {recap.summary.recorded}/{recap.summary.expected}
              </span>
              <span>
                <span className="font-semibold text-ink">{t("attendanceRate")}:</span>{" "}
                {recap.summary.rate === null ? "—" : `${recap.summary.rate}%`}
              </span>
            </div>
          ) : null}

          <section className="overflow-hidden rounded-2xl border border-line">
            <div className="grid grid-cols-7 border-b border-line bg-alt/60 text-center text-[11px] font-bold uppercase tracking-wide text-mute">
              {weekLabels.map((label, index) => (
                <div key={index} className="px-2 py-2.5">
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: mondayOffset(monthKey) }).map((_, index) => (
                <div
                  key={`blank-${index}`}
                  className="min-h-[84px] border-b border-r border-line bg-alt/40 sm:min-h-[104px]"
                />
              ))}
              {Array.from({ length: Number(lastDayOfMonth(monthKey).slice(8, 10)) }).map(
                (_, index) => {
                  const dayNumber = index + 1;
                  const key = `${monthKey}-${String(dayNumber).padStart(2, "0")}`;
                  const inRange = key >= from && key <= to;
                  const day = inRange ? dayByDate.get(key) : undefined;
                  const counts: Array<{ status: FocusStatus; value: number }> = day
                    ? [
                        { status: "PRESENT", value: day.present },
                        { status: "SICK", value: day.sick },
                        { status: "EXCUSED", value: day.excused },
                        { status: "ABSENT", value: day.absent },
                        { status: "UNRECORDED", value: day.unrecorded },
                      ]
                    : [];
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!day}
                      title={day ? t("openDay", { date: formatFullDate(key) }) : undefined}
                      onClick={() => setDetailDate(key)}
                      className={`min-h-[84px] border-b border-r border-line p-2 text-left transition-colors sm:min-h-[104px] ${
                        day
                          ? "bg-surface hover:bg-alt"
                          : "cursor-default bg-alt/40 text-mute"
                      }`}
                    >
                      <span
                        className={`inline-grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${
                          key === today ? "bg-brand text-white" : ""
                        }`}
                      >
                        {dayNumber}
                      </span>
                      {day ? (
                        <span className="mt-1 block text-[10px] leading-tight text-mute">
                          {counts
                            .filter((item) => item.value > 0)
                            .map((item) => `${statusShort(item.status)} ${item.value}`)
                            .join(" · ") || t("noRecords")}
                        </span>
                      ) : null}
                    </button>
                  );
                },
              )}
            </div>
          </section>

          {!loading && !classroom ? <EmptyHint>{t("noData")}</EmptyHint> : null}
        </div>
      )}

      <FormModal
        open={detailDate !== null}
        title={detailDate ? t("detailTitle", { date: formatFullDate(detailDate) }) : ""}
        description={t("detailSubtitle")}
        onClose={() => setDetailDate(null)}
        size="lg"
        cancelLabel={t("close")}
        extraActions={
          detailDate && detailDay ? (
            <ActionButton
              icon="download"
              variant="outline"
              onClick={() => {
                openDayExport(detailDate);
                setDetailDate(null);
              }}
            >
              {t("downloadDay")}
            </ActionButton>
          ) : null
        }
      >
        {detailDate && detailDay ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(["PRESENT", "SICK", "EXCUSED", "ABSENT", "UNRECORDED"] as FocusStatus[]).map(
                (status) => {
                  const value =
                    status === "PRESENT"
                      ? detailDay.present
                      : status === "SICK"
                        ? detailDay.sick
                        : status === "EXCUSED"
                          ? detailDay.excused
                          : status === "ABSENT"
                            ? detailDay.absent
                            : detailDay.unrecorded;
                  return (
                    <Badge key={status} tone={statusTone(status)}>
                      {statusText(status)} · {value}
                    </Badge>
                  );
                },
              )}
            </div>
            <p className="text-xs text-mute">
              {t("teacherAttendance")}: {teacherText(detailDay.teachers.map((item) => item.name))}
            </p>
            {detailStudents.length === 0 ? (
              <EmptyHint>{t("noStudents")}</EmptyHint>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {detailStudents.map((student) => {
                  const status = student.statuses[detailDate] ?? "UNRECORDED";
                  return (
                    <li
                      key={student.id}
                      className="flex items-center gap-3 px-4 py-3 text-sm"
                    >
                      <span className="shrink-0 font-semibold">{student.name}</span>
                      <span className="min-w-4 flex-1 border-b border-dashed border-line" />
                      <Badge tone={statusTone(status)}>{statusText(status)}</Badge>
                    </li>
                  );
                })}
              </ul>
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
