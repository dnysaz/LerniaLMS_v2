"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { useAuth } from "@/lib/auth";
import {
  buildCsv,
  buildKop,
  buildPdf,
  buildXlsx,
  buildZip,
  downloadBlob,
  type ReportData,
} from "@/lib/reportExport";

type ReportFormat = "pdf" | "xlsx" | "csv";

type Props = {
  open: boolean;
  onClose: () => void;
  report: ReportData | null;
};

export function ReportDownloadModal({ open, onClose, report }: Props) {
  const { user, accessToken } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [asZip, setAsZip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const extFor = (f: ReportFormat) => (f === "pdf" ? "pdf" : f === "xlsx" ? "xlsx" : "csv");

  async function handleSubmit() {
    if (!report) return;
    setBusy(true);
    setError(null);
    try {
      const kop = await buildKop(accessToken, user);
      if (asZip) {
        const blob = await buildZip(report, kop);
        downloadBlob(blob, `${report.filename.replace(/\.[^.]+$/, "")}.zip`);
      } else if (format === "pdf") {
        const blob = await buildPdf(report, kop);
        downloadBlob(blob, report.filename.endsWith(".pdf") ? report.filename : `${report.filename}.pdf`);
      } else if (format === "xlsx") {
        const blob = await buildXlsx(report, kop);
        downloadBlob(blob, report.filename.endsWith(".xlsx") ? report.filename : `${report.filename}.xlsx`);
      } else {
        const blob = buildCsv(report, kop);
        downloadBlob(blob, report.filename.endsWith(".csv") ? report.filename : `${report.filename}.csv`);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate report");
    } finally {
      setBusy(false);
    }
  }

  const formats: Array<{ value: ReportFormat; label: string; hint: string }> = [
    { value: "pdf", label: "PDF", hint: "Recommended · with header and footer" },
    { value: "xlsx", label: "Excel (.xlsx)", hint: "Spreadsheet · kop + data + footer" },
    { value: "csv", label: "CSV", hint: "Comma-separated · simple table" },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-[#0d1220]/50 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Download report"
        className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface  shadow"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Download report</h2>
            <p className="mt-1 text-sm text-mute">
              {report?.title ?? "Choose format, then download."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-mute transition-colors hover:bg-alt hover:text-ink"
          >
            <span className="text-lg leading-none">×</span>
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <fieldset>
            <legend className="text-sm font-bold">Format</legend>
            <div className="mt-2 space-y-2">
              {formats.map((f) => (
                <label
                  key={f.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${
                    format === f.value
                      ? "border-line bg-alt"
                      : "border-line hover:bg-alt"
                  }`}
                >
                  <input
                    type="radio"
                    name="report-format"
                    value={f.value}
                    checked={format === f.value}
                    onChange={() => setFormat(f.value)}
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{f.label}</span>
                    <span className="block truncate text-xs text-mute">{f.hint}</span>
                  </span>
                  {format === f.value ? (
                    <span className="text-xs font-bold text-brand">Selected</span>
                  ) : null}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 hover:bg-alt">
            <input
              type="checkbox"
              checked={asZip}
              onChange={(e) => setAsZip(e.target.checked)}
              className="h-4 w-4 shrink-0"
            />
            <span className="flex-1">
              <span className="block text-sm font-bold">Download ZIP (all formats)</span>
              <span className="block text-xs text-mute">
                Include PDF + Excel + CSV together in one ZIP. All report information is activated.
              </span>
            </span>
          </label>

          <p className="text-xs text-mute">
            Header shows school name and date for admins, otherwise LerniaLMS. Footer: Exporter
            from LerniaLMS | year. PDF uses a formatted table; Excel and CSV are plain tables.
          </p>

          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-o px-4 py-2.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={busy || !report}
            className="btn btn-p px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Generating…" : asZip ? "Download ZIP" : `Download ${extFor(format).toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
