"use client";

export type StudentImportRow = {
  line: number;
  name: string;
  email: string;
  error: string | null;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeCell(value: unknown): string {
  return String(value ?? "").trim();
}

export async function parseStudentImportFile(
  file: File,
): Promise<StudentImportRow[]> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];

  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
  });

  const knownEmails = new Set<string>();
  const parsed: StudentImportRow[] = [];

  rawRows.forEach((rawRow, index) => {
    const cells = (Array.isArray(rawRow) ? rawRow : [rawRow]).map(normalizeCell);
    if (!cells.some(Boolean)) return;

    let name: string;
    let email: string;

    if (cells.length === 1 || !cells[1]) {
      const [namePart = "", emailPart = ""] = cells[0]!.split("|");
      name = namePart.trim();
      email = emailPart.trim();
    } else {
      name = cells[0] ?? "";
      email = cells[1] ?? "";
    }

    if (name.toLowerCase() === "name" && email.toLowerCase() === "email") {
      return;
    }

    let error: string | null = null;

    if (name.length < 2) {
      error = "Name must be at least 2 characters.";
    } else if (!EMAIL_PATTERN.test(email)) {
      error = "Invalid email address.";
    } else if (knownEmails.has(email.toLowerCase())) {
      error = "Duplicate email in this file.";
    }

    if (!error) knownEmails.add(email.toLowerCase());

    parsed.push({ line: index + 1, name, email, error });
  });

  return parsed;
}

export async function downloadStudentTemplate(): Promise<void> {
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Name", "Email"],
    ["Ayu Putri", "ayu@example.com"],
    ["Bima Pratama", "bima@example.com"],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Students");
  const output = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([output], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "student-import-template.xlsx";
  anchor.click();
  URL.revokeObjectURL(url);
}
