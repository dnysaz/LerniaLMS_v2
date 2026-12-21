import JSZip from "jszip";

export const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export type XlsxCellStyle = {
  bold?: boolean;
  italic?: boolean;
  fontSize?: number;
  /** Hex RGB, with or without a leading #. */
  fontColor?: string;
  /** Solid fill hex RGB, with or without a leading #. */
  fill?: string;
  align?: "left" | "center" | "right";
  border?: boolean;
};

export type XlsxCellValue = string | number | null | undefined;

export type XlsxCell =
  | XlsxCellValue
  | { value: XlsxCellValue; style?: XlsxCellStyle };

export type XlsxOptions = {
  sheetName?: string;
  columnWidths?: number[];
  rowHeights?: number[];
  merges?: string[];
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function xlsxColumnName(index: number): string {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const remainder = (n - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function hexColor(value: string): string {
  return value.replace(/^#/, "").toUpperCase();
}

function sanitizeSheetName(value: string): string {
  const cleaned = value.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31);
  return cleaned || "Sheet1";
}

/**
 * Builds a minimal but valid `.xlsx` workbook (single sheet) without a
 * third-party spreadsheet writer. Uses `jszip`, which is already a dependency,
 * and writes every string as an inline string to avoid formula injection.
 * Cells can be plain values or `{ value, style }` objects for fonts, fills,
 * alignment, and borders.
 */
export async function buildXlsxBlob(
  rows: XlsxCell[][],
  options: XlsxOptions = {},
): Promise<Blob> {
  const sheetName = sanitizeSheetName(options.sheetName ?? "Sheet1");

  const fonts: string[] = [
    '<font><sz val="11"/><color rgb="FF0D1220"/><name val="Calibri"/></font>',
  ];
  const fills: string[] = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  const borders: string[] = [
    "<border><left/><right/><top/><bottom/><diagonal/></border>",
  ];
  const xfs: string[] = [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  ];
  const fontMap = new Map<string, number>();
  const fillMap = new Map<string, number>();
  const borderMap = new Map<string, number>();
  const xfMap = new Map<string, number>();

  function styleIndex(style?: XlsxCellStyle): number {
    if (!style) return 0;
    const bold = Boolean(style.bold);
    const italic = Boolean(style.italic);
    const fontSize = style.fontSize ?? 11;
    const fontColor = style.fontColor ? hexColor(style.fontColor) : "0D1220";
    const fill = style.fill ? hexColor(style.fill) : "";
    const align = style.align ?? "";
    const border = Boolean(style.border);
    const key = [bold, italic, fontSize, fontColor, fill, align, border].join("|");
    const cached = xfMap.get(key);
    if (cached !== undefined) return cached;

    const fontKey = [bold, italic, fontSize, fontColor].join("|");
    let fontId = fontMap.get(fontKey);
    if (fontId === undefined) {
      fontId = fonts.length;
      fontMap.set(fontKey, fontId);
      const parts: string[] = [];
      if (bold) parts.push("<b/>");
      if (italic) parts.push("<i/>");
      parts.push(`<sz val="${fontSize}"/>`);
      parts.push(`<color rgb="FF${fontColor}"/>`);
      parts.push('<name val="Calibri"/>');
      fonts.push(`<font>${parts.join("")}</font>`);
    }

    let fillId = 0;
    if (fill) {
      fillId = fillMap.get(fill) ?? -1;
      if (fillId === -1) {
        fillId = fills.length;
        fillMap.set(fill, fillId);
        fills.push(
          `<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/><bgColor indexed="64"/></patternFill></fill>`,
        );
      }
    }

    let borderId = 0;
    if (border) {
      borderId = borderMap.get("thin") ?? -1;
      if (borderId === -1) {
        borderId = borders.length;
        borderMap.set("thin", borderId);
        const side = 'style="thin"><color rgb="FFD8DEE8"/>';
        borders.push(
          `<border><left ${side}</left><right ${side}</right><top ${side}</top><bottom ${side}</bottom><diagonal/></border>`,
        );
      }
    }

    const index = xfs.length;
    xfMap.set(key, index);
    const alignment = align
      ? `<alignment horizontal="${align}" vertical="center"/>`
      : "";
    xfs.push(
      `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="${fillId ? 1 : 0}" applyBorder="${borderId ? 1 : 0}"${align ? ' applyAlignment="1"' : ""}>${alignment}</xf>`,
    );
    return index;
  }

  function cellXml(reference: string, cell: XlsxCell): string {
    const isObj =
      cell !== null && typeof cell === "object";
    const value = isObj ? cell.value : cell;
    const sIdx = isObj ? styleIndex(cell.style) : 0;
    const styleAttr = sIdx ? ` s="${sIdx}"` : "";
    if (value === null || value === undefined || value === "") {
      return styleAttr ? `<c r="${reference}"${styleAttr}/>` : "";
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      return `<c r="${reference}"${styleAttr}><v>${value}</v></c>`;
    }
    // `inlineStr` keeps values as literal text so strings such as "=SUM(...)"
    // can never be interpreted as formulas.
    return `<c r="${reference}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(
      String(value),
    )}</t></is></c>`;
  }

  const sheetRows = rows
    .map((row, rowIndex) => {
      const height = options.rowHeights?.[rowIndex];
      const heightAttr = height ? ` ht="${height}" customHeight="1"` : "";
      const cells = row
        .map((cell, columnIndex) =>
          cellXml(`${xlsxColumnName(columnIndex)}${rowIndex + 1}`, cell),
        )
        .join("");
      return `<row r="${rowIndex + 1}"${heightAttr}>${cells}</row>`;
    })
    .join("");

  const cols = options.columnWidths?.length
    ? `<cols>${options.columnWidths
        .map(
          (width, index) =>
            `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
        )
        .join("")}</cols>`
    : "";

  const merges = options.merges?.length
    ? `<mergeCells count="${options.merges.length}">${options.merges
        .map((ref) => `<mergeCell ref="${escapeXml(ref)}"/>`)
        .join("")}</mergeCells>`
    : "";

  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${sheetRows}</sheetData>${merges}</worksheet>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="${fonts.length}">${fonts.join("")}</fonts>
<fills count="${fills.length}">${fills.join("")}</fills>
<borders count="${borders.length}">${borders.join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>
</styleSheet>`;

  const files: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    "xl/styles.xml": styles,
    "xl/worksheets/sheet1.xml": worksheet,
  };

  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }

  return zip.generateAsync({ type: "blob", mimeType: XLSX_MIME });
}
