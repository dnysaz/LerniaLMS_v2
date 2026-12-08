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

/**
 * Minimal CSV/TSV parser that handles quoted fields and escaped quotes.
 * Used for `.csv` and `.txt` uploads so they do not need a spreadsheet
 * parser (and its dependencies) at all.
 */
function parseDelimitedText(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === "," || char === "\t") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);
  return rows;
}

async function readRawRows(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
    const { readSheet } = await import("read-excel-file/browser");
    const rows = await readSheet(file);
    return rows.map((row) => row.map(normalizeCell));
  }

  return parseDelimitedText(await file.text());
}

export async function parseStudentImportFile(
  file: File,
): Promise<StudentImportRow[]> {
  const rawRows = await readRawRows(file);

  const knownEmails = new Set<string>();
  const parsed: StudentImportRow[] = [];

  rawRows.forEach((rawRow, index) => {
    const cells = (Array.isArray(rawRow) ? rawRow : [rawRow]).map((cell) =>
      normalizeCell(cell),
    );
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
  const { buildXlsxBlob } = await import("@/lib/xlsx");
  const blob = await buildXlsxBlob(
    [
      ["Name", "Email"],
      ["Ayu Putri", "ayu@example.com"],
      ["Bima Pratama", "bima@example.com"],
    ],
    { sheetName: "Students", columnWidths: [24, 32] },
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "student-import-template.xlsx";
  anchor.click();
  URL.revokeObjectURL(url);
}
