"use client";

export type StudentImportRow = {
  line: number;
  name: string;
  error: string | null;
};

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

/**
 * The import only needs names: the account address is generated from the
 * name and the first password is shared by every new account.
 */
export async function parseStudentImportFile(
  file: File,
): Promise<StudentImportRow[]> {
  const rawRows = await readRawRows(file);

  const parsed: StudentImportRow[] = [];

  rawRows.forEach((rawRow, index) => {
    const cells = (Array.isArray(rawRow) ? rawRow : [rawRow]).map((cell) =>
      normalizeCell(cell),
    );
    if (!cells.some(Boolean)) return;

    const name = cells[0] ?? "";

    if (name.toLowerCase() === "name") return;

    const error =
      name.length < 2 ? "Name must be at least 2 characters." : null;

    parsed.push({ line: index + 1, name, error });
  });

  return parsed;
}

export async function downloadStudentTemplate(): Promise<void> {
  const { buildXlsxBlob } = await import("@/lib/xlsx");
  const blob = await buildXlsxBlob(
    [["Name"], ["Ayu Putri"], ["Bima Pratama"]],
    { sheetName: "Students", columnWidths: [32] },
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "student-import-template.xlsx";
  anchor.click();
  URL.revokeObjectURL(url);
}
