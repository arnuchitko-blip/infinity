import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as XLSX from "xlsx";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

interface DetectSchemaRequest {
  sheetName?: string;
  sampleRows?: unknown[][];
}

interface ExecutiveBriefRequest {
  fileName?: string;
  sheetName?: string;
  totals?: {
    target: number;
    completed: number;
    inProgress: number;
    pending: number;
    completionRate: number;
    normalCount: number;
    findingCount: number;
  };
  byType?: Array<{
    typeName: string;
    target: number;
    completed: number;
    remaining: number;
    completionRate: number;
    normalCount: number;
    findingCount: number;
  }>;
  findingsBreakdown?: Array<{
    label: string;
    count: number;
    percentage: number;
  }>;
  sampleFindings?: Array<{
    cooperative: string;
    typeName: string;
    finding: string;
    notes: string;
  }>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get("/api/spreadsheet/public", async (req: Request, res: Response) => {
    try {
      const rawId = typeof req.query.id === "string" ? req.query.id.trim() : "";
      const fileId = rawId || "1YOZ6eySe6tzwoaNn2KR28gRfdACrjK8q";
      if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
        res.status(400).json({ error: "รหัสไฟล์ Google Sheets ไม่ถูกต้อง" });
        return;
      }

      const candidateUrls = [
        `https://docs.google.com/spreadsheets/d/${encodeURIComponent(fileId)}/export?format=xlsx`,
        `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
      ];

      let buffer: ArrayBuffer | null = null;
      let contentType = "";
      let fileName = "ข้อมูลแผนการตรวจการสหกรณ์";

      for (const url of candidateUrls) {
        const upstream = await fetch(url, { redirect: "follow" });
        if (!upstream.ok) continue;

        const ct = (upstream.headers.get("content-type") || "").toLowerCase();
        if (ct.includes("text/html")) {
          continue;
        }

        const disp = upstream.headers.get("content-disposition") || "";
        const utf8Match = disp.match(/filename\*=UTF-8''([^;\n]+)/i);
        const plainMatch = disp.match(/filename="?([^";\n]+)"?/i);
        if (utf8Match?.[1]) {
          try {
            fileName = decodeURIComponent(utf8Match[1]).replace(/\.(xlsx|xls|csv)$/i, "");
          } catch {
            // keep default
          }
        } else if (plainMatch?.[1]) {
          fileName = plainMatch[1].replace(/\.(xlsx|xls|csv)$/i, "");
        }

        buffer = await upstream.arrayBuffer();
        contentType = ct;
        break;
      }

      if (!buffer) {
        res.status(403).json({
          error:
            "ไม่สามารถเข้าถึงไฟล์ Google Sheets นี้ได้โดยตรง กรุณาตรวจสอบว่าเปิดสิทธิ์การแชร์แบบ 'ทุกคนที่มีลิงก์ดูได้' แล้ว",
        });
        return;
      }

      const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
      const sheets = workbook.SheetNames.map((title) => {
        const worksheet = workbook.Sheets[title];
        const aoa = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          raw: false,
          defval: "",
          dateNF: "d mmm yyyy",
        });
        const rows = aoa.map((row) =>
          Array.isArray(row) ? row.map((cell) => (cell == null ? "" : String(cell).trim())) : []
        );
        return { title, rows };
      });

      res.json({
        id: fileId,
        name: fileName,
        mimeType: contentType || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        modifiedTime: new Date().toISOString(),
        webViewLink: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(fileId)}/edit`,
        source: "google-sheets",
        sheets,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("Public spreadsheet fetch error:", message);
      res.status(500).json({
        error: "เกิดข้อผิดพลาดในการโหลดข้อมูลจาก Google Sheets",
        details: message,
      });
    }
  });

  // --- External Audit Data Proxy (coop-audit observations & audit-coop deficiencies) ---
  const OBSERVATION_SHEET_ID = "1jTEgEHoOHWmfkXFreIQToZTPjOs9InYxJO3bc_3Xmks";
  const OBSERVATION_ISSUE_NAMES: Record<number, string> = {
    1: "การรับ-จ่ายและเก็บรักษาเงิน",
    2: "การให้เงินกู้และดอกเบี้ยเงินกู้",
    3: "การจัดหาสินค้ามาจำหน่ายเป็นเงินเชื่อ",
    4: "สหกรณ์มีผลขาดทุนสะสม",
    5: "การถือหุ้นไม่เป็นไปตามข้อบังคับ",
    6: "รับฝากเงินจากบุคคลภายนอก",
    7: "ไม่บันทึกบัญชี มาตรา 65",
    8: "มาตรฐาน ขั้นต่ำในการควบคุมภายในฯ",
    9: "การรวบรวมผลผลิต",
    10: "ปฏิบัติไม่เป็นไปตามมาตรา 54",
    11: "ปฏิบัติไม่เป็นไปตามระเบียบว่าด้วยเงินยืมทดรองจ่าย",
  };

  const parseCsvRows = (text: string): string[][] => {
    const cleanText = text.replace(/^\uFEFF/, "");
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < cleanText.length; i++) {
      const c = cleanText[i];
      if (inQuotes) {
        if (c === "\"" && cleanText[i + 1] === "\"") {
          field += "\"";
          i++;
        } else if (c === "\"") {
          inQuotes = false;
        } else {
          field += c;
        }
      } else {
        if (c === "\"") {
          inQuotes = true;
        } else if (c === ",") {
          row.push(field);
          field = "";
        } else if (c === "\r") {
          continue;
        } else if (c === "\n") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += c;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  };

  const parseBoolCell = (val: string): boolean => {
    const normalized = (val || "").trim().toUpperCase();
    return normalized === "TRUE" || normalized === "1" || normalized === "YES" || normalized === "ใช่";
  };

  const parseTsrDeficiencyRows = (html: string): Array<Record<string, unknown>> => {
    const startMarker = html.indexOf("$_TSR.router=");
    if (startMarker === -1) return [];
    const endMarker = html.indexOf("</script>", startMarker);
    const script = endMarker === -1 ? html.slice(startMarker) : html.slice(startMarker, endMarker);
    const m = /rows:(?:\$R\[\d+\]=)?\[/.exec(script);
    if (!m) return [];
    let i = m.index + m[0].length - 1;
    const len = script.length;
    const refs = new Map<string, unknown>();

    const skipWs = () => {
      while (i < len && /\s/.test(script[i])) i++;
    };
    const readRefAssign = (): string | null => {
      skipWs();
      if (script[i] === "$" && script[i + 1] === "R" && script[i + 2] === "[") {
        const close = script.indexOf("]", i + 3);
        if (close !== -1 && script[close + 1] === "=") {
          const refKey = script.slice(i + 3, close);
          i = close + 2;
          return refKey;
        }
      }
      return null;
    };
    const parseString = (): string => {
      const quote = script[i++];
      let out = "";
      while (i < len) {
        const ch = script[i++];
        if (ch === quote) return out;
        if (ch === "\\") {
          const next = script[i++];
          if (next === "n") out += "\n";
          else if (next === "r") out += "\r";
          else if (next === "t") out += "\t";
          else if (next === "b") out += "\b";
          else if (next === "f") out += "\f";
          else if (next === "u") {
            const hex = script.slice(i, i + 4);
            const code = parseInt(hex, 16);
            if (!Number.isNaN(code)) out += String.fromCharCode(code);
            i += 4;
          } else {
            out += next;
          }
        } else {
          out += ch;
        }
      }
      return out;
    };
    const parseIdent = (): string => {
      const start = i;
      while (i < len && /[a-zA-Z0-9_$]/.test(script[i])) i++;
      return script.slice(start, i);
    };
    const parseValue = (): unknown => {
      const refKey = readRefAssign();
      skipWs();
      const ch = script[i];
      let val: unknown;
      if (ch === "\"" || ch === "'") {
        val = parseString();
      } else if (ch === "[") {
        i++;
        const arr: unknown[] = [];
        skipWs();
        while (i < len && script[i] !== "]") {
          arr.push(parseValue());
          skipWs();
          if (script[i] === ",") i++;
          skipWs();
        }
        if (script[i] === "]") i++;
        val = arr;
      } else if (ch === "{") {
        i++;
        const obj: Record<string, unknown> = {};
        skipWs();
        while (i < len && script[i] !== "}") {
          skipWs();
          const key = script[i] === "\"" || script[i] === "'" ? parseString() : parseIdent();
          skipWs();
          if (script[i] === ":") i++;
          obj[key] = parseValue();
          skipWs();
          if (script[i] === ",") i++;
          skipWs();
        }
        if (script[i] === "}") i++;
        val = obj;
      } else if (ch === "!") {
        i++;
        const tok = parseIdent();
        val = tok === "0";
      } else if (ch === "-" || (ch >= "0" && ch <= "9")) {
        const start = i;
        i++;
        while (i < len && /[0-9.eE+-]/.test(script[i])) i++;
        val = Number(script.slice(start, i));
      } else if (script.slice(i, i + 3) === "$R[") {
        const close = script.indexOf("]", i + 3);
        const lookupKey = close !== -1 ? script.slice(i + 3, close) : "";
        i = close !== -1 ? close + 1 : i + 3;
        val = refs.get(lookupKey) ?? null;
      } else {
        const id = parseIdent();
        if (id === "true") val = true;
        else if (id === "false") val = false;
        else if (id === "null") val = null;
        else if (id === "undefined") val = undefined;
        else val = id;
      }
      if (refKey !== null) refs.set(refKey, val);
      return val;
    };

    const parsed = parseValue();
    return Array.isArray(parsed)
      ? parsed.filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
      : [];
  };

  let externalAuditCache: {
    expiresAt: number;
    payload: {
      observations: Array<Record<string, unknown>>;
      deficiencies: Array<Record<string, unknown>>;
      fetchedAt: string;
      sources: {
        observationsOk: boolean;
        deficienciesOk: boolean;
        observationsError?: string;
        deficienciesError?: string;
      };
    };
  } | null = null;

  app.get("/api/external/audit-data", async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === "1";
    if (!forceRefresh && externalAuditCache && Date.now() < externalAuditCache.expiresAt) {
      res.json(externalAuditCache.payload);
      return;
    }

    const fetchObservations = async () => {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${OBSERVATION_SHEET_ID}/export?format=csv&gid=0&_=${Date.now()}`;
      const resp = await fetch(csvUrl, {
        signal: AbortSignal.timeout(15000),
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const text = await resp.text();
      const rows = parseCsvRows(text).slice(1);
      const records: Array<Record<string, unknown>> = [];
      for (const a of rows) {
        const id = parseInt((a[0] || "").trim(), 10);
        const cooperative = (a[1] || "").trim();
        if (Number.isNaN(id) || !cooperative) continue;
        const issues: Array<{
          issueNumber: number;
          issueName: string;
          description: string;
          links: string[];
        }> = [];
        for (let k = 1; k <= 11; k++) {
          const base = 11 + (k - 1) * 4;
          const hasIssue = parseBoolCell(a[base] || "");
          const description = (a[base + 1] || "").trim();
          const link1 = (a[base + 2] || "").replace(/\\_/g, "_").trim();
          const link2 = (a[base + 3] || "").replace(/\\_/g, "_").trim();
          const links = [link1, link2].filter((u) => u && /^https?:\/\//i.test(u));
          if (hasIssue) {
            issues.push({
              issueNumber: k,
              issueName: OBSERVATION_ISSUE_NAMES[k] || `ประเด็น ${k}`,
              description,
              links,
            });
          }
        }
        records.push({
          id,
          cooperative,
          officer: (a[2] || "").trim(),
          group: (a[3] || "").trim(),
          selectedIssues: (a[4] || "").trim(),
          status: (a[5] || "").trim(),
          action: (a[6] || "").trim(),
          receivedDate: (a[7] || "").trim(),
          daysCount: (a[8] || "").trim(),
          receivedFixDate: (a[9] || "").trim(),
          noObservation: parseBoolCell(a[10] || ""),
          groupNotification: (a[55] || "").trim(),
          fixNote: (a[56] || "").trim(),
          issues,
        });
      }
      return records;
    };

    const fetchDeficiencies = async () => {
      const resp = await fetch("https://audit-coop.lovable.app/", {
        signal: AbortSignal.timeout(15000),
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const html = await resp.text();
      const rawRows = parseTsrDeficiencyRows(html);
      return rawRows
        .map((r) => {
          const extrasRaw = Array.isArray(r.extras) ? r.extras : [];
          const extras = extrasRaw
            .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
            .map((e) => ({
              label: typeof e.label === "string" ? e.label.trim() : "",
              value: typeof e.value === "string" ? e.value.trim() : "",
            }))
            .filter((e) => e.label || e.value);
          return {
            no: typeof r.no === "string" ? r.no.trim() : String(r.no ?? ""),
            fiscalYear: typeof r.fiscalYear === "string" ? r.fiscalYear.trim() : "",
            cooperative: typeof r.cooperative === "string" ? r.cooperative.trim() : "",
            orderNo: typeof r.orderNo === "string" ? r.orderNo.trim() : "",
            orderDate: typeof r.orderDate === "string" ? r.orderDate.trim() : "",
            caseDescription: typeof r.caseDescription === "string" ? r.caseDescription.trim() : "",
            status: typeof r.status === "string" ? r.status.trim() : "",
            remark: typeof r.remark === "string" ? r.remark.trim() : "",
            extras,
          };
        })
        .filter((r) => r.cooperative);
    };

    const [obsResult, defResult] = await Promise.allSettled([
      fetchObservations(),
      fetchDeficiencies(),
    ]);

    const observationsOk = obsResult.status === "fulfilled";
    const deficienciesOk = defResult.status === "fulfilled";
    const observations = observationsOk ? obsResult.value : [];
    const deficiencies = deficienciesOk ? defResult.value : [];
    const observationsError =
      obsResult.status === "rejected" ? String(obsResult.reason?.message || obsResult.reason) : undefined;
    const deficienciesError =
      defResult.status === "rejected" ? String(defResult.reason?.message || defResult.reason) : undefined;

    if (!observationsOk) console.error("External observations fetch failed:", observationsError);
    if (!deficienciesOk) console.error("External deficiencies fetch failed:", deficienciesError);

    const payload = {
      observations,
      deficiencies,
      fetchedAt: new Date().toISOString(),
      sources: {
        observationsOk,
        deficienciesOk,
        observationsError,
        deficienciesError,
      },
    };

    if (observationsOk && deficienciesOk) {
      externalAuditCache = {
        expiresAt: Date.now() + 5 * 60 * 1000,
        payload,
      };
    }

    res.status(observationsOk || deficienciesOk ? 200 : 502).json(payload);
  });

  app.get("/api/external/pdf", async (req: Request, res: Response) => {
    try {
      const rawId = typeof req.query.id === "string" ? req.query.id.trim() : "";
      if (!/^[a-zA-Z0-9_-]{15,100}$/.test(rawId)) {
        res.status(400).json({ error: "รหัสไฟล์เอกสารไม่ถูกต้อง" });
        return;
      }
      const isDownload = req.query.download === "1";
      const upstreamUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(rawId)}`;
      const upstream = await fetch(upstreamUrl, {
        redirect: "follow",
        signal: AbortSignal.timeout(25000),
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({
          error: "ไม่สามารถเข้าถึงไฟล์เอกสารนี้ได้",
        });
        return;
      }
      const ct = (upstream.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("text/html")) {
        res.status(403).json({
          error: "ไฟล์เอกสารนี้จำกัดสิทธิ์การเข้าถึงหรือไม่ใช่ไฟล์ PDF",
        });
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      const looksLikePdf = buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
      const contentType = looksLikePdf ? "application/pdf" : ct || "application/octet-stream";
      const safeFilename = `audit-document-${rawId.slice(0, 8)}.pdf`;

      res.setHeader("Content-Type", contentType);
      res.setHeader(
        "Content-Disposition",
        `${isDownload ? "attachment" : "inline"}; filename="${safeFilename}"`
      );
      res.setHeader("Cache-Control", "public, max-age=1800");
      res.send(buffer);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("External PDF proxy error:", message);
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการโหลดไฟล์เอกสาร", details: message });
    }
  });

  app.post("/api/ai/detect-schema", async (req: Request, res: Response) => {
    try {
      const body = req.body as DetectSchemaRequest;
      const sampleRows = Array.isArray(body?.sampleRows) ? body.sampleRows.slice(0, 20) : [];
      if (sampleRows.length === 0) {
        res.status(400).json({ error: "ไม่พบข้อมูลตัวอย่างสำหรับวิเคราะห์โครงสร้างตาราง" });
        return;
      }

      const ai = getGeminiClient();
      const formattedRows = sampleRows
        .map((row, idx) => `Row ${idx}: ${JSON.stringify(row)}`)
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        store: false,
        system_instruction:
          "คุณเป็นผู้เชี่ยวชาญการวิเคราะห์โครงสร้างตารางข้อมูลตรวจการสหกรณ์ของไทย (กรมส่งเสริมสหกรณ์ / สำนักงานสหกรณ์จังหวัด) จงวิเคราะห์แถวตัวอย่างเพื่อระบุแถวหัวตาราง โหมดข้อมูล (detail = รายการรายสหกรณ์แต่ละแห่ง, summary = ตารางสรุปยอดรวมแยกตามประเภทการตรวจ) และหมายเลขคอลัมน์ (0-indexed, ใส่ -1 หากไม่มีคอลัมน์นั้น)",
        input: `ชื่อชีต: ${body.sheetName || "ไม่ระบุ"}\n\nข้อมูล 20 แถวแรก:\n${formattedRows}`,
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headerRowIndex: {
                type: "integer",
                description: "0-indexed row number of the column headers",
              },
              mode: {
                type: "string",
                enum: ["detail", "summary"],
                description: "Whether rows represent individual cooperative records or aggregated type summaries",
              },
              columns: {
                type: "object",
                properties: {
                  inspectionType: { type: "integer" },
                  cooperativeName: { type: "integer" },
                  status: { type: "integer" },
                  finding: { type: "integer" },
                  targetCount: { type: "integer" },
                  completedCount: { type: "integer" },
                  remainingCount: { type: "integer" },
                  inspector: { type: "integer" },
                  inspectDate: { type: "integer" },
                  area: { type: "integer" },
                  notes: { type: "integer" },
                },
                required: [
                  "inspectionType",
                  "cooperativeName",
                  "status",
                  "finding",
                  "targetCount",
                  "completedCount",
                  "remainingCount",
                  "inspector",
                  "inspectDate",
                  "area",
                  "notes",
                ],
              },
            },
            required: ["headerRowIndex", "mode", "columns"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "ไม่สามารถวิเคราะห์โครงสร้างคอลัมน์ได้" });
        return;
      }
      res.json(JSON.parse(rawText));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("Schema detection error:", message);
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการวิเคราะห์โครงสร้างตาราง", details: message });
    }
  });

  app.post("/api/ai/executive-brief", async (req: Request, res: Response) => {
    try {
      const body = req.body as ExecutiveBriefRequest;
      if (!body?.totals || !Array.isArray(body?.byType)) {
        res.status(400).json({ error: "ข้อมูลสรุปไม่ครบถ้วนสำหรับการจัดทำบันทึกผู้บริหาร" });
        return;
      }

      const ai = getGeminiClient();
      const payloadSummary = JSON.stringify(
        {
          fileName: body.fileName,
          sheetName: body.sheetName,
          totals: body.totals,
          byType: body.byType,
          findingsBreakdown: body.findingsBreakdown ?? [],
          sampleFindings: (body.sampleFindings ?? []).slice(0, 15),
        },
        null,
        2
      );

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        store: false,
        system_instruction:
          "คุณคือที่ปรึกษาอาวุโสด้านการตรวจการสหกรณ์ จัดทำ 'บันทึกสรุปผู้บริหาร' ภาษาไทยอย่างเป็นทางการ กระชับ ชัดเจน ตรงประเด็น และเข้าใจง่าย โดยอ้างอิงเฉพาะตัวเลขจริงที่ได้รับเท่านั้น ห้ามแต่งตัวเลขหรือข้อมูลเพิ่ม ใช้ภาษาทางการราชการไทยที่สุภาพและเฉียบคม",
        input: `กรุณาจัดทำบันทึกสรุปผู้บริหารจากผลการตรวจการสหกรณ์ต่อไปนี้:\n${payloadSummary}`,
        generation_config: {
          thinking_level: "high",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headline: {
                type: "string",
                description: "พาดหัวสรุปใจความสำคัญสำหรับผู้บริหาร 1 ประโยค",
              },
              overviewParagraph: {
                type: "string",
                description: "ย่อหน้าสรุปภาพรวมผลการดำเนินการและร้อยละความก้าวหน้า 2-3 ประโยค",
              },
              keyHighlights: {
                type: "array",
                items: { type: "string" },
                description: "ประเด็นสำคัญที่โดดเด่นพร้อมตัวเลขประกอบ 3 ข้อ",
              },
              priorityAttention: {
                type: "array",
                items: { type: "string" },
                description: "ประเด็นเร่งด่วนหรือประเภทการตรวจที่ควรเร่งรัดติดตาม 2-3 ข้อ",
              },
              recommendations: {
                type: "array",
                items: { type: "string" },
                description: "ข้อเสนอแนะเชิงบริหารที่เป็นรูปธรรม 2 ข้อ",
              },
            },
            required: [
              "headline",
              "overviewParagraph",
              "keyHighlights",
              "priorityAttention",
              "recommendations",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "ไม่ได้รับข้อความตอบกลับจากระบบวิเคราะห์" });
        return;
      }
      res.json(JSON.parse(rawText));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("Executive brief error:", message);
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการสร้างบันทึกสรุปผู้บริหาร", details: message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
