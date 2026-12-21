"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import {
  attendanceApi,
  type AttendanceRecap,
  type AttendanceRecapClass,
  type AttendanceStatus,
} from "@/lib/api";
import type { ReportData } from "@/lib/reportExport";

import { ActionButton, EmptyHint, FormField, FormSelect, TableShell } from "./PageKit";
import { Badge, SectionCard, StatCard } from "./Primitives";
import { ReportDownloadModal } from "./ReportDownloadModal";

type ChipTone = "green" | "sun" | "violet" | "red" | "neutral";

type Props = {
  token: string | null;
  classes: Array<{ id: string; name: string; code?: string }>;
  classId: string;
  onClassIdChange: (classId: string) => void;
  refreshKey: number;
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

function statusTone(status?: AttendanceStatus | string | null): ChipTone {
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

  useEffect(() => {
    if (!token) return;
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

  const formatShortDate = useMemo(
    () => (value: string) =>
      new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "2-digit",
        timeZone: "UTC",
      }).format(new Date(`${value}T00:00:00.000Z`)),
    [locale],
  );

  function statusText(status?: AttendanceStatus | string | null): string {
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

  function statusShort(status?: AttendanceStatus | string | null): string {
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

  function openExport() {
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
        rows.push([
          t("exportStudent"),
          classroom.name,
          student.name,
          student.present,
          student.sick,
          student.excused,
          student.absent,
          student.unrecorded,
          student.rate === null ? "" : `${student.rate}%`,
          "",
          "",
        ]);
        for (const day of classroom.days) {
          const status = student.statuses[day.date] ?? null;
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
            statusText(status),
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

  const summary = recap?.summary;
  const hasRows = Boolean(recap && recap.classes.length > 0);

  function renderClass(classroom: AttendanceRecapClass) {
    const teacherCount = classroom.days.reduce(
      (sum, day) => sum + day.teachers.length,
      0,
    );
    return (
      <div key={classroom.id} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
              {t("recorded")}: {classroom.summary.recorded}/{classroom.summary.expected}
              {" · "}
              {t("attendanceRate")}:{" "}
              {classroom.summary.rate === null ? "—" : `${classroom.summary.rate}%`}
              {" · "}
              {t("teacherAttendance")}: {teacherCount}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="green">{t("present")} {classroom.summary.present}</Badge>
            <Badge tone="sun">{t("sick")} {classroom.summary.sick}</Badge>
            <Badge tone="violet">{t("excused")} {classroom.summary.excused}</Badge>
            <Badge tone="red">{t("absent")} {classroom.summary.absent}</Badge>
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-mute">
            {t("dailySummary")}
          </h4>
          <TableShell minWidth={760}>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-4 py-3 font-bold">{t("date")}</th>
                <th className="px-3 py-3 font-bold">{t("present")}</th>
                <th className="px-3 py-3 font-bold">{t("sick")}</th>
                <th className="px-3 py-3 font-bold">{t("excused")}</th>
                <th className="px-3 py-3 font-bold">{t("absent")}</th>
                <th className="px-3 py-3 font-bold">{t("unrecorded")}</th>
                <th className="px-4 py-3 font-bold">{t("teachers")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {classroom.days.map((day) => (
                <tr key={day.date}>
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold">
                    {formatFullDate(day.date)}
                  </td>
                  <td className="px-3 py-2.5">{day.present}</td>
                  <td className="px-3 py-2.5">{day.sick}</td>
                  <td className="px-3 py-2.5">{day.excused}</td>
                  <td className="px-3 py-2.5">{day.absent}</td>
                  <td className="px-3 py-2.5 text-mute">{day.unrecorded}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {day.teachers.length ? (
                        day.teachers.map((teacher) => (
                          <Badge key={teacher.id} tone="green">
                            {teacher.name}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-mute">{t("noTeachers")}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-mute">
            {t("studentMatrix")}
          </h4>
          {classroom.students.length === 0 ? (
            <EmptyHint>{t("noStudents")}</EmptyHint>
          ) : (
            <TableShell minWidth={560 + classroom.days.length * 64}>
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="sticky left-0 z-10 bg-surface px-4 py-3 font-bold">
                    {t("student")}
                  </th>
                  <th className="px-3 py-3 font-bold">{t("present")}</th>
                  <th className="px-3 py-3 font-bold">{t("sick")}</th>
                  <th className="px-3 py-3 font-bold">{t("excused")}</th>
                  <th className="px-3 py-3 font-bold">{t("absent")}</th>
                  <th className="px-3 py-3 font-bold">{t("unrecorded")}</th>
                  <th className="px-3 py-3 font-bold">{t("rate")}</th>
                  {classroom.days.map((day) => (
                    <th
                      key={day.date}
                      className="px-2 py-3 text-center font-bold"
                      title={formatFullDate(day.date)}
                    >
                      {formatShortDate(day.date)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {classroom.students.map((student) => (
                  <tr key={student.id}>
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-surface px-4 py-2.5 font-semibold">
                      {student.name}
                      {student.studentCode ? (
                        <span className="ml-2 text-xs font-normal text-mute">
                          {student.studentCode}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">{student.present}</td>
                    <td className="px-3 py-2.5">{student.sick}</td>
                    <td className="px-3 py-2.5">{student.excused}</td>
                    <td className="px-3 py-2.5">{student.absent}</td>
                    <td className="px-3 py-2.5 text-mute">{student.unrecorded}</td>
                    <td className="px-3 py-2.5">
                      {student.rate === null ? "—" : `${student.rate}%`}
                    </td>
                    {classroom.days.map((day) => {
                      const status = student.statuses[day.date] ?? null;
                      return (
                        <td key={day.date} className="px-2 py-2 text-center">
                          <span title={statusText(status)}>
                            <Badge tone={statusTone(status)}>
                              {statusShort(status)}
                            </Badge>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </div>
      </div>
    );
  }

  return (
    <SectionCard
      title={t("title")}
      description={t("subtitle")}
      action={
        <ActionButton
          icon="download"
          disabled={!hasRows}
          onClick={openExport}
        >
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

      {error ? <p className="mt-4 text-sm text-red-500">{error}</p> : null}
      {loading ? <p className="mt-4 text-sm text-mute">{t("loading")}</p> : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard
          stat={{
            label: t("present"),
            value: summary ? String(summary.present) : "—",
            caption: t("recorded"),
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("sick"),
            value: summary ? String(summary.sick) : "—",
            caption: t("recorded"),
            icon: "heart",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("excused"),
            value: summary ? String(summary.excused) : "—",
            caption: t("recorded"),
            icon: "file-text",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("absent"),
            value: summary ? String(summary.absent) : "—",
            caption: t("recorded"),
            icon: "alert",
            tone: "red",
          }}
        />
        <StatCard
          stat={{
            label: t("unrecorded"),
            value: summary ? String(summary.unrecorded) : "—",
            caption: t("expected"),
            icon: "clock",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("attendanceRate"),
            value: summary?.rate === null || !summary ? "—" : `${summary.rate}%`,
            caption: `${summary?.recorded ?? 0}/${summary?.expected ?? 0}`,
            icon: "chart",
            tone: "brand",
          }}
        />
      </div>

      <div className="mt-6 space-y-8">
        {!loading && !hasRows ? (
          <EmptyHint>{t("noData")}</EmptyHint>
        ) : (
          recap?.classes.map(renderClass)
        )}
      </div>

      <ReportDownloadModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        report={report}
      />
    </SectionCard>
  );
}
