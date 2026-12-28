import * as XLSX from "xlsx";
import type { SheetTabRaw, SpreadsheetDocument } from "../types/inspection";

export const DEFAULT_SPREADSHEET_URL =
  "https://docs.google.com/spreadsheets/d/1YOZ6eySe6tzwoaNn2KR28gRfdACrjK8q/edit?usp=drivesdk&ouid=112493904832938877695&rtpof=true&sd=true";
export const DEFAULT_SPREADSHEET_ID = "1YOZ6eySe6tzwoaNn2KR28gRfdACrjK8q";

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return DEFAULT_SPREADSHEET_ID;

  const docsMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch?.[1]) return docsMatch[1];

  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch?.[1]) return idParamMatch[1];

  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) {
    return trimmed;
  }

  return trimmed;
}

function normalizeGridRows(rawRows: unknown[][]): string[][] {
  return rawRows.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell).trim())) : []
  );
}

function parseExcelBuffer(buffer: ArrayBuffer): SheetTabRaw[] {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  return workbook.SheetNames.map((name) => {
    const worksheet = workbook.Sheets[name];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      raw: false,
      defval: "",
      dateNF: "d mmm yyyy",
    });
    return {
      title: name,
      rows: normalizeGridRows(aoa),
    };
  });
}

export async function fetchPublicSpreadsheet(urlOrId: string): Promise<SpreadsheetDocument> {
  const fileId = extractSpreadsheetId(urlOrId);
  const res = await fetch(`/api/spreadsheet/public?id=${encodeURIComponent(fileId)}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || "ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้");
  }
  return json as SpreadsheetDocument;
}

export async function parseLocalSpreadsheetFile(file: File): Promise<SpreadsheetDocument> {
  const buffer = await file.arrayBuffer();
  const sheets = parseExcelBuffer(buffer);
  return {
    id: `local-${file.name}`,
    name: file.name.replace(/\.(xlsx|xls|csv)$/i, ""),
    mimeType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    modifiedTime: new Date(file.lastModified).toISOString(),
    source: "local-file",
    sheets,
  };
}
