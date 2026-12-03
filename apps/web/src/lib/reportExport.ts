import type { UserProfile } from "@lernialms/shared";
import { settingsApi } from "./api";

export type ReportData = {
  title: string;
  filename: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  summaryLines?: Array<[string, string]>;
};

export type ReportKop = {
  lines: string[];
  dateLine: string;
  footerText: string;
};

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function footerTextFor(): string {
  return `Exporter from LerniaLMS | ${new Date().getFullYear()}`;
}

export async function buildKop(
  token: string | null,
  user: UserProfile | null,
): Promise<ReportKop> {
  const dateLine = formatDate(new Date());
  if (!user) {
    return {
      lines: ["LERN​IALMS"],
      dateLine,
      footerText: footerTextFor(),
    };
  }
  if (user.role === "ADMIN" && user.schoolName) {
    let address: string | null = null;
    try {
      const raw: unknown = await settingsApi.list(token);
      const list = Array.isArray(raw) ? (raw as any[]) : [];
      const find = (...keys: string[]) =>
        list.find((s) => keys.includes(String(s.key)) && String(s.value ?? "").trim());
      const addr = find("address", "schoolAddress", "location");
      const city = find("city", "schoolCity");
      const parts = [addr?.value, city?.value].filter(Boolean);
      if (parts.length) address = parts.join(", ");
    } catch {
      address = null;
    }
    const lines = [user.schoolName];
    if (address) lines.push(address);
    return { lines, dateLine, footerText: footerTextFor() };
  }
  if (user.role === "SUPERADMIN") {
    return {
      lines: ["LerniaLMS Platform"],
      dateLine,
      footerText: footerTextFor(),
    };
  }
  if (user.schoolName) {
    return {
      lines: [user.schoolName],
      dateLine,
      footerText: footerTextFor(),
    };
  }
  return {
    lines: ["LerniaLMS"],
    dateLine,
    footerText: footerTextFor(),
  };
}

function csvEscape(v: string | number): string {
  const s = String(v ?? "");
  if (s.includes('"') || s.includes(",") || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildCsv(report: ReportData, kop: ReportKop): Blob {
  const lines: string[] = [];
  lines.push(...kop.lines);
  lines.push(report.title);
  if (report.summaryLines) {
    for (const [k, v] of report.summaryLines) lines.push(`${k}: ${v}`);
  }
  lines.push("");
  lines.push(report.columns.map(csvEscape).join(","));
  for (const r of report.rows) {
    lines.push(r.map(csvEscape).join(","));
  }
  lines.push("");
  lines.push(kop.footerText);
  const csv = lines.join("\r\n");
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}

export async function buildXlsx(report: ReportData, kop: ReportKop): Promise<Blob> {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([]);
  const aoa: Array<Array<string | number>> = [];
  aoa.push([kop.lines[0] ?? ""]);
  for (const l of kop.lines.slice(1)) aoa.push([l]);
  aoa.push([report.title]);
  if (report.summaryLines) {
    for (const [k, v] of report.summaryLines) aoa.push([`${k}: ${v}`]);
  }
  aoa.push([]);
  aoa.push(report.columns);
  for (const r of report.rows) aoa.push(r);
  aoa.push([]);
  aoa.push([kop.footerText]);

  const ws2 = XLSX.utils.aoa_to_sheet(aoa);
  ws2["!cols"] = report.columns.map((_, i) => ({ wch: Math.max(16, 14 + i * 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws2, "Report");
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  void ws;
  return new Blob([buf as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export async function buildPdf(report: ReportData, kop: ReportKop): Promise<Blob> {
  const [{ jsPDF }] = await Promise.all([import("jspdf")]) as any;
  const autoTableMod = await import("jspdf-autotable");
  const autoTable = (autoTableMod as any).default ?? autoTableMod;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  // Embed Sora (the same display font as the website) so the PDF matches
  // the LerniaLMS pages exactly. Falls back to helvetica if unavailable.
  const FAN = await (async (): Promise<string> => {
    try {
      const res = await fetch(
        "https://raw.githubusercontent.com/google/fonts/main/ofl/sora/Sora%5Bwght%5D.ttf",
      );
      if (!res.ok) return "helvetica";
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      doc.addFileToVFS("Sora.ttf", btoa(binary));
      doc.addFont("Sora.ttf", "Sora", "normal");
      doc.addFont("Sora.ttf", "Sora", "bold");
      return "Sora";
    } catch {
      return "helvetica";
    }
  })();

  function fitFont(text: string, maxWidth: number, startSize: number, style: string): number {
    let size = startSize;
    doc.setFont(FAN, style);
    while (size > 6) {
      doc.setFontSize(size);
      if (doc.getTextWidth(text) <= maxWidth) break;
      size -= 0.5;
    }
    return size;
  }

  // --- Kop header: plain white header like the app navbar ---
  const headerH = 24;
  const bannerY = 10;

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, bannerY, contentW, headerH, "F");

  // Brand icon: plain blue square + graduation cap "cap", same as app navbar
  const iconSize = 9;
  const rowX = margin + 5;
  const iconX = rowX;
  const rowTop = bannerY + 4;
  const iconY = rowTop;
  doc.setFillColor(37, 72, 245);
  doc.rect(iconX, iconY, iconSize, iconSize, "F");
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.55);
  doc.setLineCap("round" as any);
  const ox = iconX;
  const oy = iconY;
  const k = iconSize / 24;
  const px = (x: number) => ox + x * k;
  const py = (y: number) => oy + y * k;
  doc.line(px(22), py(10), px(12), py(5));
  doc.line(px(12), py(5), px(2), py(10));
  doc.line(px(2), py(10), px(12), py(15));
  doc.line(px(12), py(15), px(22), py(10));
  doc.line(px(6), py(12), px(6), py(17));
  doc.line(px(6), py(17), px(12), py(19));
  doc.line(px(12), py(19), px(18), py(17));
  doc.line(px(18), py(17), px(18), py(12));

  const rawMain = kop.lines[0] ?? "LerniaLMS";
  const isBrandMain = rawMain === "LerniaLMS" || rawMain === "LerniaLMS Platform";
  const schoolName = isBrandMain ? null : rawMain;
  const addressLine = kop.lines[1] ?? null;

  const leftW = contentW - 24;
  const brandSize = fitFont("LerniaLMS", leftW, 14, "bold");
  doc.setFont(FAN, "bold");
  doc.setFontSize(brandSize);
  doc.setTextColor(13, 18, 32);
  const brandY = rowTop + 6;
  doc.text("LerniaLMS", rowX + iconSize + 3, brandY);

  if (schoolName) {
    const schoolSize = fitFont(schoolName, leftW, 9, "normal");
    doc.setFont(FAN, "normal");
    doc.setFontSize(schoolSize);
    doc.setTextColor(58, 65, 88);
    doc.text(schoolName, rowX + iconSize + 3, brandY + 6);
  }

  if (addressLine) {
    const addrSize = fitFont(addressLine, leftW, 7.5, "normal");
    doc.setFont(FAN, "normal");
    doc.setFontSize(addrSize);
    doc.setTextColor(110, 118, 139);
    doc.text(addressLine, rowX + iconSize + 3, brandY + 11.5);
  }

  // Report title band below the pill
  const titleY = bannerY + headerH + 4;
  doc.setFillColor(238, 241, 250);
  doc.roundedRect(margin, titleY, contentW, 10, 2, 2, "F");
  const titleText = report.title;
  const titleSize = fitFont(titleText, contentW - 12 - 48, 11, "bold");
  doc.setTextColor(13, 18, 32);
  doc.setFont(FAN, "bold");
  doc.setFontSize(titleSize);
  doc.text(titleText, margin + 6, titleY + 7);
  doc.setFont(FAN, "normal");
  doc.setFontSize(8);
  doc.setTextColor(90, 99, 120);
  doc.text(
    `Generated ${new Date().toLocaleString("en-GB")}`,
    margin + contentW - 6,
    titleY + 7,
    { align: "right" },
  );

  let y = titleY + 15;

  // Summary block: two-column key/value in a bordered box
  if (report.summaryLines && report.summaryLines.length) {
    const colW = contentW / 2;
    const rows = report.summaryLines;
    const lineCount = Math.ceil(rows.length / 2);
    const boxH = lineCount * 5.5 + 8;
    doc.setDrawColor(230, 233, 241);
    doc.setFillColor(250, 251, 253);
    doc.roundedRect(margin, y, contentW, boxH, 2, 2, "FD");
    let sy = y + 7;
    doc.setFontSize(8.5);
    for (let i = 0; i < rows.length; i += 1) {
      const [k, v] = rows[i]!;
      const colX = margin + (i % 2 === 0 ? 6 : colW + 6);
      if (i % 2 === 0 && i > 0) sy += 5.5;
      doc.setFont(FAN, "bold");
      doc.setTextColor(90, 99, 120);
      doc.text(String(k), colX, sy);
      doc.setFont(FAN, "bold");
      doc.setTextColor(13, 18, 32);
      doc.text(String(v), colX + 34, sy, { maxWidth: colW - 40 });
    }
    y += boxH + 5;
  }
  doc.setTextColor(0);

  autoTable(doc, {
    startY: y,
    head: [report.columns],
    body: report.rows.map((r) => r.map((c) => String(c ?? ""))),
    didDrawPage: (data: any) => {
      doc.setFontSize(8);
      doc.setTextColor(110);
      doc.text(
        kop.footerText,
        pageW / 2,
        pageH - 8,
        { align: "center" },
      );
      doc.text(
        `Page ${data.pageNumber}`,
        pageW - margin,
        pageH - 8,
        { align: "right" },
      );
      doc.setTextColor(0);
    },
    styles: {
      fontSize: 9,
      font: FAN,
      lineColor: [230, 233, 241],
      lineWidth: 0.3,
    },
    headStyles: {
      font: FAN,
      fontStyle: "bold",
      textColor: [90, 99, 120],
      fillColor: [255, 255, 255],
    },
    alternateRowStyles: { fillColor: [248, 249, 251] },
  });

  return new Promise<Blob>((resolve, reject) => {
    try {
      const out = doc.output("blob") as Blob;
      resolve(out);
    } catch (e) {
      reject(e);
    }
  });
}

export async function buildZip(report: ReportData, kop: ReportKop): Promise<Blob> {
  const JSZipMod = await import("jszip");
  const JSZip = (JSZipMod as any).default ?? JSZipMod;
  const zip = new JSZip();
  const base = report.filename.replace(/\.[^.]+$/, "");
  const [pdf, xlsx, csv] = await Promise.all([
    buildPdf(report, kop),
    buildXlsx(report, kop),
    Promise.resolve(buildCsv(report, kop)),
  ]);
  zip.file(`${base}.pdf`, pdf);
  zip.file(`${base}.xlsx`, xlsx);
  zip.file(`${base}.csv`, csv);
  return zip.generateAsync({ type: "blob" });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
