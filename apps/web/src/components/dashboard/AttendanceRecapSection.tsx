"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import {
  attendanceApi,
  type AttendanceRecap,
  type AttendanceStatus,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { buildKop, downloadBlob } from "@/lib/reportExport";
import {
  buildXlsxBlob,
  xlsxColumnName,
  type XlsxCell,
  type XlsxCellStyle,
} from "@/lib/xlsx";

import { FormModal } from "@/components/ui/FormModal";
import { ActionButton, EmptyHint, TableShell } from "./PageKit";
import { Badge, SectionCard } from "./Primitives";

type ChipTone = "green" | "sun" | "violet" | "red" | "neutral";
type FocusStatus = AttendanceStatus | "UNRECORDED";

type ClassCard = {
  id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  homeroomTeacherName?: string | null;
  studentCount?: number;
  isActive?: boolean;
};

type Props = {
  token: string | null;
  classes: ClassCard[];
  classId: string;
  onClassIdChange: (classId: string) => void;
  refreshKey: number;
};

const XLSX_BRAND = "2548F5";
const XLSX_TEXT = "0D1220";
const XLSX_MUTED = "64748B";
const XLSX_SOFT = "F4F7FE";

const STATUS_XLSX_STYLE: Record<string, XlsxCellStyle> = {
  PRESENT: {
    fill: "DCFCE7",
    fontColor: "166534",
    bold: true,
    fontSize: 10,
    align: "center",
    border: true,
  },
  SICK: {
    fill: "FEF3C7",
    fontColor: "92400E",
    bold: true,
    fontSize: 10,
    align: "center",
    border: true,
  },
  EXCUSED: {
    fill: "DBEAFE",
    fontColor: "1D4ED8",
    bold: true,
    fontSize: 10,
    align: "center",
    border: true,
  },
  ABSENT: {
    fill: "FEE2E2",
    fontColor: "991B1B",
    bold: true,
    fontSize: 10,
    align: "center",
    border: true,
  },
  UNRECORDED: {
    fill: "F1F5F9",
    fontColor: "64748B",
    bold: true,
    fontSize: 10,
    align: "center",
    border: true,
  },
};

const STATUS_SOFT: Record<FocusStatus, string> = {
  PRESENT: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  SICK: "bg-amber-400/15 text-amber-700 dark:text-amber-400",
  EXCUSED: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  ABSENT: "bg-red-500/10 text-red-700 dark:text-red-400",
  UNRECORDED: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const STATUS_DOT: Record<FocusStatus, string> = {
  PRESENT: "bg-emerald-500",
  SICK: "bg-amber-400",
  EXCUSED: "bg-blue-500",
  ABSENT: "bg-red-500",
  UNRECORDED: "bg-slate-400",
};

const DAY_STATUSES: FocusStatus[] = [
  "PRESENT",
  "SICK",
  "EXCUSED",
  "ABSENT",
  "UNRECORDED",
];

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
  const { user } = useAuth();
  const today = toDateInputValue(new Date());
  const [monthKey, setMonthKey] = useState(() => today.slice(0, 7));
  const [recap, setRecap] = useState<AttendanceRecap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailDate, setDetailDate] = useState<string | null>(null);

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

  const formatTime = useMemo(
    () => (value: string) => {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "—";
      return new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    },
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

  async function downloadExcel(
    dates: string[],
    title: string,
    filename: string,
    summaryLines: Array<[string, string]> = [],
  ) {
    if (!classroom) return;
    setError(null);
    try {
      const kop = await buildKop(token, user);
      const lastCol = xlsxColumnName(dates.length);
      const aoa: XlsxCell[][] = [];
      const rowHeights: number[] = [];
      const merges: string[] = [];

      function pushRow(
        cells: XlsxCell[],
        height?: number,
        mergeAcross = false,
      ) {
        const rowNumber = aoa.length + 1;
        if (height) rowHeights[rowNumber - 1] = height;
        if (mergeAcross) merges.push(`A${rowNumber}:${lastCol}${rowNumber}`);
        aoa.push(cells);
      }

      pushRow(
        [
          {
            value: kop.lines[0] ?? "",
            style: {
              bold: true,
              fontSize: 16,
              fontColor: XLSX_TEXT,
              align: "left",
            },
          },
        ],
        30,
        true,
      );
      for (const line of kop.lines.slice(1)) {
        pushRow(
          [
            {
              value: line,
              style: { fontSize: 10, fontColor: XLSX_MUTED, align: "left" },
            },
          ],
          18,
          true,
        );
      }
      pushRow(
        [
          {
            value: title,
            style: {
              bold: true,
              fontSize: 13,
              fontColor: "FFFFFF",
              fill: XLSX_BRAND,
              align: "left",
            },
          },
        ],
        26,
        true,
      );
      for (const [key, value] of summaryLines) {
        const rowNumber = aoa.length + 1;
        rowHeights[rowNumber - 1] = 20;
        aoa.push([
          {
            value: key,
            style: {
              bold: true,
              fontSize: 10,
              fontColor: "475569",
              fill: XLSX_SOFT,
              align: "left",
              border: true,
            },
          },
          {
            value,
            style: {
              fontSize: 10,
              fontColor: XLSX_TEXT,
              fill: XLSX_SOFT,
              align: "left",
              border: true,
            },
          },
        ]);
        if (dates.length > 1) {
          merges.push(`B${rowNumber}:${lastCol}${rowNumber}`);
        }
      }

      aoa.push([]);

      const headerBase: XlsxCellStyle = {
        bold: true,
        fontSize: 10,
        fontColor: "FFFFFF",
        fill: XLSX_BRAND,
        border: true,
      };
      pushRow(
        [
          {
            value: t("exportName"),
            style: { ...headerBase, align: "left" },
          },
          ...dates.map((date) => ({
            value: Number(date.slice(8, 10)),
            style: { ...headerBase, align: "center" as const },
          })),
        ],
        22,
      );

      const nameStyle: XlsxCellStyle = {
        fontSize: 10,
        fontColor: XLSX_TEXT,
        align: "left",
        border: true,
      };
      const futureStyle: XlsxCellStyle = {
        fontSize: 10,
        align: "center",
        border: true,
      };
      for (const student of classroom.students) {
        const row: XlsxCell[] = [{ value: student.name, style: nameStyle }];
        for (const date of dates) {
          if (date > to) {
            row.push({ value: "", style: futureStyle });
            continue;
          }
          const raw = student.statuses[date] ?? "UNRECORDED";
          const label = raw === "UNRECORDED" ? "NC" : statusText(raw);
          row.push({
            value: label,
            style: STATUS_XLSX_STYLE[raw] ?? STATUS_XLSX_STYLE.UNRECORDED,
          });
        }
        pushRow(row, 20);
      }

      aoa.push([]);
      pushRow(
        [
          {
            value: kop.footerText,
            style: {
              italic: true,
              fontSize: 9,
              fontColor: XLSX_MUTED,
              align: "left",
            },
          },
        ],
        18,
        true,
      );

      const blob = await buildXlsxBlob(aoa, {
        sheetName: "Attendance",
        columnWidths: [26, ...dates.map(() => 11)],
        rowHeights,
        merges,
      });
      downloadBlob(
        blob,
        filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failedToLoad"));
    }
  }

  function openDayExport(date: string) {
    if (!classroom || !dayByDate.has(date)) return;
    void downloadExcel(
      [date],
      t("exportDayTitle", { date: formatFullDate(date) }),
      `attendance-${classroom.code ?? classroom.id}-${date}`,
      [
        [t("class"), `${classroom.name}${classroom.code ? ` · ${classroom.code}` : ""}`],
        [t("date"), formatFullDate(date)],
      ],
    );
  }

  function openMonthExport() {
    if (!classroom || !recap) return;
    const totalDays = Number(lastDayOfMonth(monthKey).slice(8, 10));
    const dates = Array.from(
      { length: totalDays },
      (_, index) => `${monthKey}-${String(index + 1).padStart(2, "0")}`,
    );
    void downloadExcel(
      dates,
      t("exportMonthTitle", {
        classroom: classroom.name,
        month: formatMonth(monthKey),
      }),
      `attendance-${classroom.code ?? classroom.id}-${monthKey}`,
      [
        [t("class"), `${classroom.name}${classroom.code ? ` · ${classroom.code}` : ""}`],
        [t("range"), `${formatFullDate(from)} – ${formatFullDate(to)}`],
        [t("recorded"), `${recap.summary.recorded}/${recap.summary.expected}`],
        [
          t("attendanceRate"),
          recap.summary.rate === null ? "—" : `${recap.summary.rate}%`,
        ],
      ],
    );
  }

  const detailDay = detailDate ? dayByDate.get(detailDate) : undefined;
  const detailStudents = detailDate ? (classroom?.students ?? []) : [];
  const detailRecorded = detailDay ? detailDay.total - detailDay.unrecorded : 0;
  const detailRate =
    detailDay && detailDay.total > 0
      ? Math.round((detailRecorded / detailDay.total) * 100)
      : null;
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
        classes.length === 0 ? (
          <EmptyHint>{t("noClasses")}</EmptyHint>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {classes.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onClassIdChange(item.id)}
                  className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-bg text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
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
                        {item.isActive === false ? (
                          <Badge tone="neutral">{t("inactive")}</Badge>
                        ) : null}
                        <Badge tone="brand">{t("class")}</Badge>
                      </div>
                      <h2 className="line-clamp-2 text-base font-bold leading-snug transition-colors group-hover:text-brand">
                        {item.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-mute">
                        <Icon name="file" className="h-3.5 w-3.5 shrink-0" />
                        {item.code ?? "—"}
                      </p>
                      {item.homeroomTeacherName ? (
                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-mute">
                          <Icon name="user" className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.homeroomTeacherName}</span>
                        </p>
                      ) : null}
                      {item.description ? (
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-mute">
                          {item.description}
                        </p>
                      ) : null}
                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-mute">
                          <Icon name="users" className="h-4 w-4 shrink-0" />
                          {item.studentCount ?? 0} {t("students")}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
                          {t("openCalendar")}
                          <Icon
                            name="arrow"
                            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )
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
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-mute">
                  {t("range")}
                </p>
                <p className="mt-1 text-sm font-bold leading-snug">
                  {formatFullDate(from)} – {formatFullDate(to)}
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-mute">
                  {t("recorded")}
                </p>
                <p className="mt-1 text-xl font-bold leading-none">
                  {recap.summary.recorded}
                  <span className="text-sm font-semibold text-mute">
                    /{recap.summary.expected}
                  </span>
                </p>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-alt">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{
                      width: `${recap.summary.expected ? Math.min(100, (recap.summary.recorded / recap.summary.expected) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-mute">
                  {t("attendanceRate")}
                </p>
                <p className="mt-1 text-xl font-bold leading-none text-brand">
                  {recap.summary.rate === null ? "—" : `${recap.summary.rate}%`}
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-mute">
            <span className="font-bold uppercase tracking-wide text-ink">
              {t("legend")}:
            </span>
            {DAY_STATUSES.map((status) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[status]}`}
                />
                {statusText(status)}
              </span>
            ))}
          </div>

          <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
            <div className="grid grid-cols-7 border-b border-line bg-alt/70 text-center text-[11px] font-bold uppercase tracking-wide text-mute">
              {weekLabels.map((label, index) => (
                <div
                  key={index}
                  className={`px-2 py-3 ${
                    index === 6 ? "bg-red-500/5 text-red-500" : ""
                  }`}
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: mondayOffset(monthKey) }).map((_, index) => (
                <div
                  key={`blank-${index}`}
                  className={`min-h-[92px] border-b border-r border-line sm:min-h-[116px] ${
                    (mondayOffset(monthKey) + index) % 7 === 6
                      ? "bg-red-500/5"
                      : "bg-alt/30"
                  }`}
                />
              ))}
              {Array.from({ length: Number(lastDayOfMonth(monthKey).slice(8, 10)) }).map(
                (_, index) => {
                  const dayNumber = index + 1;
                  const key = `${monthKey}-${String(dayNumber).padStart(2, "0")}`;
                  const inRange = key >= from && key <= to;
                  const isSunday = (mondayOffset(monthKey) + index) % 7 === 6;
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
                  const visibleCounts = counts.filter((item) => item.value > 0);
                  const allPresent = Boolean(
                    day &&
                      day.total > 0 &&
                      day.present === day.total &&
                      day.sick === 0 &&
                      day.excused === 0 &&
                      day.absent === 0 &&
                      day.unrecorded === 0,
                  );
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!day}
                      title={
                        allPresent
                          ? t("allPresent")
                          : day
                            ? t("openDay", { date: formatFullDate(key) })
                            : undefined
                      }
                      onClick={() => setDetailDate(key)}
                      className={`group relative flex min-h-[92px] flex-col items-stretch border-b border-r border-line p-2 text-left transition-all sm:min-h-[116px] sm:p-2.5 ${
                        day
                          ? isSunday
                            ? "cursor-pointer bg-red-500/[0.04] hover:z-10 hover:bg-red-500/10 hover:shadow-md"
                            : "cursor-pointer bg-surface hover:z-10 hover:bg-alt hover:shadow-md"
                          : isSunday
                            ? "cursor-default bg-red-500/[0.04] text-mute"
                            : "cursor-default bg-alt/30 text-mute"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className={`inline-grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition-colors ${
                            key === today
                              ? "bg-brand text-white shadow-sm shadow-brand/30"
                              : isSunday
                                ? "text-red-500"
                                : day
                                  ? "text-ink group-hover:bg-surface"
                                  : "text-mute"
                          }`}
                        >
                          {dayNumber}
                        </span>
                        {allPresent ? (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                          </span>
                        ) : null}
                      </div>
                      {day ? (
                        visibleCounts.length ? (
                          <div className="mt-auto flex flex-wrap gap-1 pt-2">
                            {visibleCounts.map((item) => (
                              <span
                                key={item.status}
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${STATUS_SOFT[item.status]}`}
                              >
                                {item.status === "UNRECORDED"
                                  ? "NC"
                                  : statusShort(item.status)}
                                {item.value}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="mt-auto block pt-2 text-[10px] leading-tight text-mute">
                            {t("noRecords")}
                          </span>
                        )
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
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {DAY_STATUSES.map((status) => {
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
                  <div
                    key={status}
                    className={`rounded-2xl border border-line p-3 ${STATUS_SOFT[status]}`}
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide opacity-80">
                      <span
                        className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`}
                      />
                      {statusText(status)}
                    </p>
                    <p className="mt-1 text-2xl font-bold leading-none">{value}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-mute">
                    {t("attendanceRate")}
                  </p>
                  <p className="mt-1 text-2xl font-bold leading-none text-brand">
                    {detailRate === null ? "—" : `${detailRate}%`}
                  </p>
                </div>
                <p className="text-xs font-semibold text-mute">
                  {t("recorded")}: {detailRecorded}/{detailDay.total}
                </p>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-alt">
                <div
                  className="h-full rounded-full bg-brand transition-all"
                  style={{ width: `${detailRate ?? 0}%` }}
                />
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-line bg-alt/30 p-4">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-mute">
                  <Icon name="file" className="h-4 w-4 shrink-0" />
                  {t("activityNote")}
                </p>
                {detailDay.notes ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                    {detailDay.notes}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-mute">{t("noActivityNote")}</p>
                )}
              </div>

              <div className="rounded-2xl border border-line bg-alt/30 p-4">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-mute">
                  <Icon name="user" className="h-4 w-4 shrink-0" />
                  {t("teacherAttendance")}
                </p>
                {detailDay.teachers.length === 0 ? (
                  <p className="mt-2 text-sm text-mute">{t("noTeachers")}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {detailDay.teachers.map((teacher) => (
                      <li
                        key={teacher.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">
                            {teacher.name}
                          </span>
                          <span className="block text-[11px] text-mute">
                            {t("markedAt", {
                              time: formatTime(teacher.markedAt),
                            })}
                          </span>
                        </span>
                        <Badge tone={statusTone(teacher.status)}>
                          {statusText(teacher.status)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">{t("studentList")}</h4>
                <span className="text-xs font-semibold text-mute">
                  {detailStudents.length} {t("students")}
                </span>
              </div>
              {detailStudents.length === 0 ? (
                <EmptyHint>{t("noStudents")}</EmptyHint>
              ) : (
                <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-surface">
                  {detailStudents.map((student, index) => {
                    const status = student.statuses[detailDate] ?? "UNRECORDED";
                    return (
                      <li
                        key={student.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-alt/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-alt text-xs font-bold text-mute">
                            {index + 1}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">
                              {student.name}
                            </span>
                            {student.studentCode ? (
                              <span className="block text-[11px] font-medium text-mute">
                                {student.studentCode}
                              </span>
                            ) : null}
                          </span>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_SOFT[status]}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`}
                          />
                          {statusText(status)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </FormModal>
    </SectionCard>
  );
}
