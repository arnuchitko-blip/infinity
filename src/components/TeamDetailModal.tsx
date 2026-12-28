import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  X,
  Users,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  FileText,
  Loader2,
  RefreshCw,
  ClipboardList,
  Scale,
  ExternalLink,
  Download,
  Printer,
} from "lucide-react";
import type {
  ExternalAuditDataResponse,
  ExternalDeficiencyRecord,
  ExternalObservationRecord,
  InspectionAnalytics,
  NormalizedInspectionRow,
} from "../types/inspection";
import { getTypeTheme } from "./ExecutiveCharts";
import {
  buildModalPdf,
  exportModalToPdf,
  formatThaiPrintTimestamp,
  isInIframe,
  triggerModalPrint,
} from "../utils/printModal";
import { PdfPrintPreviewOverlay } from "./PdfPrintPreviewOverlay";

interface TeamDetailModalProps {
  teamName: string | null;
  analytics: InspectionAnalytics | null;
  onClose: () => void;
  onSelectCooperative: (row: NormalizedInspectionRow) => void;
}

let cachedExternalData: ExternalAuditDataResponse | null = null;

function normalizeTeamKey(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

const COOP_NAME_ALIASES: Record<string, string> = {
  "สหกรณ์ออมทรัพย์พนักงานยาสูบ": "สหกรณ์ออมทรัพย์พนักงานยาสูบแพร่",
};

function normalizeCoopName(name: string): string {
  return name
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])\1+/g, "$1")
    .replace(/สกก\./g, "สหกรณ์การเกษตร")
    .replace(/สกก\s+/g, "สหกรณ์การเกษตร")
    .replace(/สอ\./g, "สหกรณ์ออมทรัพย์")
    .replace(/\s+/g, "")
    .replace(/\.|ฯ|-/g, "")
    .toLowerCase();
}

function normalizeCoopNameLoose(name: string): string {
  const base = normalizeCoopName(name).replace(/จำกัด$/g, "");
  return COOP_NAME_ALIASES[base] ?? base;
}

function matchCoopName(a: string, b: string): boolean {
  if (!a || !b) return false;
  const na = normalizeCoopName(a);
  const nb = normalizeCoopName(b);
  if (na === nb) return true;
  const la = normalizeCoopNameLoose(a);
  const lb = normalizeCoopNameLoose(b);
  return la.length > 0 && la === lb;
}

function cleanMultilineText(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const THAI_MONTH_MAP: Array<[RegExp, number]> = [
  [/ม\.?\s*ค\.?|มกราคม/, 1],
  [/ก\.?\s*พ\.?|กุมภาพันธ์/, 2],
  [/มี\.?\s*ค\.?|มีนาคม/, 3],
  [/เม\.?\s*ย\.?|เมษายน/, 4],
  [/พ\.?\s*ค\.?|พฤษภาคม/, 5],
  [/มิ\.?\s*ย\.?|มิถุนายน/, 6],
  [/ก\.?\s*ค\.?|กรกฎาคม/, 7],
  [/ส\.?\s*ค\.?|สิงหาคม/, 8],
  [/ก\.?\s*ย\.?|กันยายน/, 9],
  [/ต\.?\s*ค\.?|ตุลาคม/, 10],
  [/พ\.?\s*ย\.?|พฤศจิกายน/, 11],
  [/ธ\.?\s*ค\.?|ธันวาคม/, 12],
];

function getPlannedMonthSortKey(plannedMonth?: string): number {
  if (!plannedMonth) return 999999;
  const tokens = plannedMonth
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s !== "-");
  if (tokens.length === 0) return 999999;

  let minKey = 999999;
  for (const token of tokens) {
    let monthNum = 0;
    for (const [pattern, num] of THAI_MONTH_MAP) {
      if (pattern.test(token)) {
        monthNum = num;
        break;
      }
    }
    if (!monthNum) continue;
    const yearMatch = token.match(/(25\d{2}|\d{2})/);
    let year = 2570;
    if (yearMatch) {
      const y = parseInt(yearMatch[1], 10);
      year = y < 100 ? 2500 + y : y;
    } else {
      year = monthNum >= 10 ? 2569 : 2570;
    }
    const key = year * 100 + monthNum;
    if (key < minKey) minKey = key;
  }
  return minKey;
}

function extractDriveFileId(rawUrl: string): string | null {
  const driveFileMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch?.[1]) return driveFileMatch[1];
  const driveOpenMatch = rawUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpenMatch?.[1]) return driveOpenMatch[1];
  return null;
}

function getDocumentPreviewUrl(rawUrl: string): string {
  const fileId = extractDriveFileId(rawUrl);
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }
  return rawUrl;
}

function getDirectPdfUrl(rawUrl: string, download = false): string {
  const fileId = extractDriveFileId(rawUrl);
  if (fileId) {
    return `/api/external/pdf?id=${encodeURIComponent(fileId)}${download ? "&download=1" : ""}`;
  }
  return rawUrl;
}

function hasActiveObservation(records: ExternalObservationRecord[]): boolean {
  return records.some((rec) => !rec.noObservation && rec.issues.length > 0);
}

function isResolvedObservation(status: string): boolean {
  return status.includes("แล้วเสร็จ") || status.includes("แก้ไขแล้ว");
}

function getSheetFindingMeta(row: NormalizedInspectionRow) {
  const obsCount = row.observations?.length ?? 0;
  if (row.findingCategory === "critical") {
    return {
      label: obsCount > 0 ? `แผนตรวจ: พบข้อสังเกตสำคัญ (${obsCount} ประเด็น)` : `แผนตรวจ: ${row.findingRaw || "พบข้อสังเกตสำคัญ"}`,
      className: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
      icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
    };
  }
  if (row.findingCategory === "observation") {
    return {
      label: obsCount > 0 ? `แผนตรวจ: พบข้อสังเกต (${obsCount} ประเด็น)` : `แผนตรวจ: ${row.findingRaw || "พบข้อสังเกต"}`,
      className: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
      icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
    };
  }
  if (row.findingCategory === "normal") {
    return {
      label: `แผนตรวจ: ${row.findingRaw || "ปกติ / ไม่พบข้อสังเกต"}`,
      className: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
    };
  }
  return null;
}

function getObsStatusBadgeClass(status: string): string {
  if (status.includes("แก้ไขแล้วเสร็จ")) return "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]";
  if (status.includes("อยู่ระหว่าง")) return "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]";
  if (status.includes("ไม่มี")) return "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]";
  return "bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]";
}

function getDeficiencyStatusBadgeClass(status: string): string {
  if (status.includes("ยุติ") || status.includes("เรียบร้อย") || (status.includes("แล้วเสร็จ") && !status.includes("ติดตาม"))) {
    return "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]";
  }
  if (status.includes("ต้องติดตาม")) return "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]";
  return "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]";
}

export const TeamDetailModal: React.FC<TeamDetailModalProps> = ({
  teamName,
  analytics,
  onClose,
  onSelectCooperative,
}) => {
  const [externalData, setExternalData] = useState<ExternalAuditDataResponse | null>(
    cachedExternalData
  );
  const [isLoadingExternal, setIsLoadingExternal] = useState(false);
  const [externalError, setExternalError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    cooperative: string;
    title: string;
    links: string[];
    activeIndex: number;
  } | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(true);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [printTimestamp, setPrintTimestamp] = useState("");
  const [printPreview, setPrintPreview] = useState<{
    url: string;
    filename: string;
    title: string;
  } | null>(null);
  const modalCardRef = useRef<HTMLDivElement>(null);
  const printCleanupRef = useRef<(() => void) | null>(null);

  const closePrintPreview = useCallback(() => {
    setPrintPreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      printCleanupRef.current?.();
      printCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (printPreview?.url) URL.revokeObjectURL(printPreview.url);
    };
  }, [printPreview?.url]);

  const handleExportPdf = useCallback(async () => {
    if (!teamName || !modalCardRef.current || isExportingPdf) return;
    setPdfError(null);
    setIsExportingPdf(true);
    setPrintTimestamp(formatThaiPrintTimestamp());
    try {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      await exportModalToPdf(modalCardRef.current, `รายงานรายละเอียดทีมตรวจ_${teamName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างไฟล์ PDF";
      setPdfError(`ไม่สามารถสร้างไฟล์ PDF ได้: ${msg}`);
    } finally {
      setIsExportingPdf(false);
    }
  }, [teamName, isExportingPdf]);

  const handlePrintReport = useCallback(async () => {
    if (!teamName || isExportingPdf) return;
    setPdfError(null);

    // Inside sandboxed iframes (e.g. AI Studio preview), direct window.print() is blocked.
    // Generate the crisp A4 PDF and open our in-app print preview overlay instead.
    if (isInIframe() && modalCardRef.current) {
      setIsExportingPdf(true);
      setPrintTimestamp(formatThaiPrintTimestamp());
      try {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
        const generated = await buildModalPdf(
          modalCardRef.current,
          `รายงานรายละเอียดทีมตรวจ_${teamName}`
        );
        setPrintPreview({
          url: generated.url,
          filename: generated.filename,
          title: `ข้อมูลรายละเอียด: ${teamName}`,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างตัวอย่างก่อนพิมพ์";
        setPdfError(`ไม่สามารถสร้างตัวอย่างก่อนพิมพ์ได้: ${msg}`);
      } finally {
        setIsExportingPdf(false);
      }
      return;
    }

    printCleanupRef.current?.();
    printCleanupRef.current = triggerModalPrint(
      `รายงานรายละเอียดทีมตรวจ_${teamName}`,
      () => {
        setPrintTimestamp(formatThaiPrintTimestamp());
        setIsPrinting(true);
      },
      () => {
        setIsPrinting(false);
        printCleanupRef.current = null;
      }
    );
  }, [teamName, isExportingPdf]);

  const loadExternalData = useCallback(async (forceRefresh = false) => {
    setIsLoadingExternal(true);
    setExternalError(null);
    try {
      const url = forceRefresh ? "/api/external/audit-data?refresh=1" : "/api/external/audit-data";
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`ไม่สามารถดึงข้อมูลได้ (HTTP ${resp.status})`);
      }
      const data = (await resp.json()) as ExternalAuditDataResponse;
      if (data.sources.observationsOk && data.sources.deficienciesOk) {
        cachedExternalData = data;
      }
      setExternalData(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล";
      setExternalError(msg);
    } finally {
      setIsLoadingExternal(false);
    }
  }, []);

  useEffect(() => {
    if (!teamName) return;
    if (!cachedExternalData) {
      void loadExternalData(false);
    }
  }, [teamName, loadExternalData]);

  useEffect(() => {
    if (!teamName) {
      setPreviewDoc(null);
      closePrintPreview();
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (printPreview) {
          closePrintPreview();
        } else if (previewDoc) {
          setPreviewDoc(null);
        } else {
          onClose();
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [teamName, onClose, previewDoc, printPreview, closePrintPreview]);

  const teamRows = useMemo(() => {
    if (!teamName || !analytics) return [];
    const targetKey = normalizeTeamKey(teamName);
    return analytics.rows
      .filter((r) => normalizeTeamKey(r.inspector || "") === targetKey)
      .sort((a, b) => {
        const ka = getPlannedMonthSortKey(a.plannedMonth);
        const kb = getPlannedMonthSortKey(b.plannedMonth);
        if (ka !== kb) return ka - kb;
        return a.cooperativeName.localeCompare(b.cooperativeName, "th");
      });
  }, [teamName, analytics]);

  const matchedByRowId = useMemo(() => {
    const result = new Map<
      string,
      {
        observations: ExternalObservationRecord[];
        deficiencies: ExternalDeficiencyRecord[];
      }
    >();
    if (!externalData) return result;
    for (const r of teamRows) {
      result.set(r.id, {
        observations: externalData.observations.filter((o) =>
          matchCoopName(o.cooperative, r.cooperativeName)
        ),
        deficiencies: externalData.deficiencies.filter((d) =>
          matchCoopName(d.cooperative, r.cooperativeName)
        ),
      });
    }
    return result;
  }, [teamRows, externalData]);

  if (!teamName || !analytics) return null;

  const targetKey = normalizeTeamKey(teamName);
  const rosterTeam = analytics.teamRoster.find(
    (t) => normalizeTeamKey(t.teamName) === targetKey
  );
  const teamMembers =
    rosterTeam?.members ??
    teamRows.find((r) => r.teamMembers && r.teamMembers.length > 0)?.teamMembers ??
    [];

  const completedCount = teamRows.filter((r) => r.statusCategory === "completed").length;
  const targetCount = teamRows.length;
  const pct = targetCount > 0 ? ((completedCount / targetCount) * 100).toFixed(1) : "0.0";

  // Count distinct cooperatives with active external observations / deficiencies
  const coopWithObsSet = new Set<string>();
  const coopWithDefSet = new Set<string>();
  for (const r of teamRows) {
    const matched = matchedByRowId.get(r.id);
    if (!matched) continue;
    const key = normalizeCoopName(r.cooperativeName);
    if (hasActiveObservation(matched.observations)) coopWithObsSet.add(key);
    if (matched.deficiencies.length > 0) coopWithDefSet.add(key);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
      className={`modal-print-root fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-2xs ${
        isPrinting ? "modal-print-active" : "no-print"
      }`}
      onClick={onClose}
    >
      <div
        ref={modalCardRef}
        className="modal-print-card bg-white border border-[#E2E8F0] rounded-lg sm:rounded-xl shadow-2xl max-w-4xl w-full max-h-[94dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          data-pdf-block="header"
          className="px-3.5 py-3 sm:px-6 sm:py-4 bg-[#172554] text-white flex items-center justify-between gap-2 sm:gap-3 shrink-0 print:rounded-none print:px-4 print:py-3"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-1.5 sm:p-2 bg-white/10 rounded-lg shrink-0">
              <Users className="w-4 h-4 sm:w-5 sm:h-5 text-[#FCD34D]" />
            </div>
            <div className="min-w-0">
              <h2 id="team-modal-title" className="text-sm sm:text-lg font-bold leading-snug break-words">
                ข้อมูลรายละเอียด: {teamName}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#CBD5E1] line-clamp-2 sm:line-clamp-none">
                รายชื่อคณะผู้ตรวจการ สหกรณ์ที่รับผิดชอบ ข้อมูลข้อสังเกต และข้อบกพร่องสหกรณ์
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={isExportingPdf}
              title="ดาวน์โหลดรายงาน PDF"
              aria-label="ดาวน์โหลดรายงาน PDF"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[34px] min-w-[34px] text-xs font-semibold text-[#172554] bg-[#FCD34D] hover:bg-[#FDE047] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">{isExportingPdf ? "กำลังสร้าง..." : "PDF"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              disabled={isExportingPdf}
              title="สั่งพิมพ์รายงาน"
              aria-label="สั่งพิมพ์รายงาน"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[34px] min-w-[34px] text-xs font-medium text-white bg-white/15 hover:bg-white/25 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>พิมพ์</span>
            </button>
            <button
              type="button"
              onClick={() => void loadExternalData(true)}
              disabled={isLoadingExternal}
              title="ดึงข้อมูลข้อสังเกตและข้อบกพร่องล่าสุด"
              aria-label="รีเฟรชข้อมูล"
              className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 min-h-[34px] min-w-[34px] text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoadingExternal ? "animate-spin" : ""}`} />
              <span className="hidden md:inline">รีเฟรชข้อมูล</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="p-1.5 min-h-[34px] min-w-[34px] flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Print-only / PDF Official Metadata Banner */}
        <div
          data-pdf-block="banner"
          data-pdf-banner="true"
          className="hidden print:flex items-center justify-between gap-4 px-4 py-2 bg-[#F8FAFC] border-b border-[#CBD5E1] text-[11px] text-[#334155]"
        >
          <span>สำนักงานสหกรณ์จังหวัดแพร่ · โครงการตรวจการสหกรณ์ ประจำปีงบประมาณ 2570</span>
          <span className="shrink-0 font-mono-num">
            พิมพ์เมื่อ: {printTimestamp || formatThaiPrintTimestamp()}
          </span>
        </div>

        {/* Scrollable Content Body */}
        <div className="modal-print-scroll p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
          {/* Summary Stats */}
          <div
            data-pdf-block="stats"
            className="modal-print-avoid-break grid grid-cols-2 sm:grid-cols-5 gap-3 bg-[#F8FAFC] p-3 sm:p-4 rounded-lg border border-[#E2E8F0] text-center"
          >
            <div>
              <div className="text-xs text-[#64748B]">แผนรับผิดชอบ</div>
              <div className="text-lg font-bold text-[#0F172A] font-mono-num mt-0.5">
                {targetCount} แห่ง
              </div>
            </div>
            <div>
              <div className="text-xs text-[#64748B]">ตรวจแล้ว</div>
              <div className="text-lg font-bold text-[#16A34A] font-mono-num mt-0.5">
                {completedCount} แห่ง
              </div>
            </div>
            <div>
              <div className="text-xs text-[#64748B]">ร้อยละความสำเร็จ</div>
              <div className="text-lg font-bold text-[#1E3A8A] font-mono-num mt-0.5">
                {pct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#64748B]">ข้อสังเกตผู้สอบบัญชี</div>
              <div className="text-lg font-bold text-[#D97706] font-mono-num mt-0.5">
                {isLoadingExternal && !externalData ? "..." : `${coopWithObsSet.size} แห่ง`}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-xs text-[#64748B]">คำสั่งแก้ไขข้อบกพร่อง</div>
              <div className="text-lg font-bold text-[#DC2626] font-mono-num mt-0.5">
                {isLoadingExternal && !externalData ? "..." : `${coopWithDefSet.size} แห่ง`}
              </div>
            </div>
          </div>

          {/* Members Roster */}
          {teamMembers.length > 0 && (
            <div data-pdf-block="roster" className="modal-print-avoid-break space-y-2.5">
              <h3 className="text-xs font-bold text-[#0F172A] tracking-wide flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1E3A8A]" />
                <span>รายชื่อคณะผู้ตรวจการในชุดนี้ ({teamMembers.length} คน)</span>
              </h3>
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                {teamMembers.map((m, idx) => (
                  <div
                    key={`${m.name}-${idx}`}
                    className="flex items-center justify-between gap-3 text-xs sm:text-sm py-1 border-b border-[#BFDBFE]/50 last:border-b-0 sm:last:border-b sm:[&:nth-last-child(-n+2)]:border-b-0"
                  >
                    <span className="font-semibold text-[#0F172A]">{m.name}</span>
                    <span className="text-[#1E3A8A] font-medium bg-white px-2 py-0.5 rounded-sm border border-[#BFDBFE] shrink-0 text-xs">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* External Fetch Status Banner (only if loading or error) */}
          {isLoadingExternal && !externalData && (
            <div className="no-print flex items-center justify-center gap-2.5 py-5 px-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#334155]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" />
              <span>กำลังดึงข้อมูลข้อสังเกตและข้อบกพร่องสหกรณ์...</span>
            </div>
          )}

          {externalError && (
            <div className="no-print flex items-center justify-between gap-3 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#991B1B]">
              <span>ไม่สามารถโหลดข้อมูลข้อสังเกต/ข้อบกพร่องได้: {externalError}</span>
              <button
                type="button"
                onClick={() => void loadExternalData(true)}
                className="px-2.5 py-1 bg-white border border-[#FECACA] rounded-sm font-semibold hover:bg-[#FEE2E2] cursor-pointer shrink-0"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {/* Assigned Cooperatives + Fetched Observations & Deficiencies */}
          <div className="space-y-3">
            <h3 data-pdf-block="heading" className="text-xs font-bold text-[#0F172A] tracking-wide flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#1E3A8A]" />
              <span>รายชื่อสหกรณ์ที่รับผิดชอบ ข้อสังเกต และข้อบกพร่อง ({teamRows.length} รายการ)</span>
            </h3>

            {teamRows.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                ไม่พบรายการสหกรณ์ที่รับผิดชอบในชุดตรวจนี้
              </div>
            ) : (
              <div className="space-y-4">
                {teamRows.map((r) => {
                  const theme = getTypeTheme(r.inspectionType);
                  const sheetFinding = getSheetFindingMeta(r);
                  const matched = matchedByRowId.get(r.id);
                  const obsRecords = matched?.observations ?? [];
                  const defRecords = matched?.deficiencies ?? [];
                  const obsHasIssues = hasActiveObservation(obsRecords);
                  const obsSourceOk = externalData?.sources.observationsOk ?? false;
                  const defSourceOk = externalData?.sources.deficienciesOk ?? false;
                  const hasPlanObservations = Boolean(r.observations && r.observations.length > 0);
                  const hasPlanNotes = Boolean(r.notes && r.notes.trim() !== "" && r.notes.trim() !== "-");

                  return (
                    <div
                      key={r.id}
                      data-pdf-block="card"
                      data-pdf-gap-after="4.5"
                      className="border border-[#CBD5E1] rounded-lg overflow-hidden bg-white shadow-2xs"
                    >
                      {/* Cooperative Header */}
                      <div
                        data-pdf-sub-block="coop-head"
                        data-pdf-keep-next="true"
                        data-pdf-gap-before="3"
                        data-pdf-reserve="44"
                        className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectCooperative(r);
                            }}
                            className="text-left text-sm sm:text-[15px] font-bold text-[#0F172A] hover:text-[#1E3A8A] hover:underline cursor-pointer transition-colors block"
                          >
                            {r.cooperativeName}
                          </button>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                            <span className={`inline-flex items-center gap-1 font-semibold ${theme.accentText}`}>
                              <span className={`w-1.5 h-1.5 rounded-xs ${theme.dotBg}`} />
                              {r.inspectionType}
                            </span>
                            <span>·</span>
                            <span>แผนเดือน: {r.plannedMonth || "-"}</span>
                            {r.inspectDate && r.inspectDate !== "-" && (
                              <>
                                <span>·</span>
                                <span>วันที่เข้าตรวจ: {r.inspectDate}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap self-start sm:self-center ${
                            r.statusCategory === "completed"
                              ? "bg-[#DCFCE7] text-[#166534]"
                              : r.statusCategory === "in_progress"
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : "bg-[#F1F5F9] text-[#475569]"
                          }`}
                        >
                          {r.statusCategory === "completed" ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{r.statusRaw}</span>
                        </span>
                      </div>

                      {/* Body: Sheet Finding + Inline Plan Details + External Observations + External Deficiencies */}
                      <div className="p-4 space-y-3">
                        {/* Sheet Finding Summary & Inline Plan Details */}
                        {(sheetFinding || hasPlanObservations || hasPlanNotes || r.attachmentLink) && (
                          <div className="rounded-md border border-[#E2E8F0] overflow-hidden bg-[#F8FAFC]/60">
                            {sheetFinding && (
                              <div
                                data-pdf-sub-block="sub-head"
                                data-pdf-keep-next={hasPlanObservations || hasPlanNotes ? "true" : undefined}
                                className={`px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 ${
                                  hasPlanObservations || hasPlanNotes || r.attachmentLink
                                    ? "border-b border-[#E2E8F0]"
                                    : ""
                                }`}
                              >
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${sheetFinding.className}`}
                                >
                                  {sheetFinding.icon}
                                  <span>{sheetFinding.label}</span>
                                </span>
                                {r.attachmentLink && (
                                  <a
                                    href={r.attachmentLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="no-print inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md transition-colors shadow-2xs whitespace-nowrap"
                                  >
                                    <FileText className="w-3 h-3 text-[#FCD34D] shrink-0" />
                                    <span>หนังสือแจ้งสหกรณ์แก้ไขข้อสังเกต ↗</span>
                                  </a>
                                )}
                              </div>
                            )}

                            {hasPlanObservations ? (
                              <div className="p-3 sm:p-3.5 space-y-2 bg-white">
                                <div
                                  data-pdf-sub-block="sub-head"
                                  data-pdf-keep-next="true"
                                  className="text-[11px] font-bold text-[#334155]"
                                >
                                  รายละเอียดผลการตรวจตามแผน ({r.observations!.length} ประเด็น)
                                </div>
                                <div className="space-y-2">
                                  {r.observations!.map((obs, obsIdx) => {
                                    const formattedObs = obs
                                      .replace(/(\s+[123456789]\)\s+|[123456789]\)\s+)/g, "\n• ")
                                      .replace(/(\s+[123456789]\.\s+)/g, "\n• ");
                                    const parts = formattedObs.split("\n");

                                    return (
                                      <div
                                        key={obsIdx}
                                        data-pdf-sub-block="item"
                                        className="modal-print-avoid-break bg-[#F8FAFC] border border-[#CBD5E1] rounded-md p-2.5 sm:p-3 flex items-start gap-2.5"
                                      >
                                        <span className="shrink-0 w-5 h-5 rounded-full bg-[#1E3A8A] text-white font-mono-num text-[11px] font-bold flex items-center justify-center mt-0.5">
                                          {obsIdx + 1}
                                        </span>
                                        <div className="text-xs text-[#0F172A] leading-relaxed break-words flex-1 space-y-1">
                                          {parts.map((part, partIdx) => (
                                            <div
                                              key={partIdx}
                                              className={
                                                partIdx > 0
                                                  ? "pl-3.5 text-[#334155] font-normal mt-1"
                                                  : ""
                                              }
                                            >
                                              {part}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : hasPlanNotes ? (
                              <div
                                data-pdf-sub-block="item"
                                className="p-3 sm:p-3.5 bg-white text-xs text-[#334155] leading-relaxed whitespace-pre-line break-words"
                              >
                                <span className="font-semibold text-[#0F172A]">บันทึกผลการตรวจตามแผน: </span>
                                {r.notes}
                              </div>
                            ) : null}
                          </div>
                        )}

                        {/* 1) ข้อสังเกตผู้สอบบัญชี (coop-audit data) */}
                        <div className="rounded-md border border-[#E2E8F0] overflow-hidden">
                          <div
                            data-pdf-sub-block="sub-head"
                            data-pdf-keep-next="true"
                            className="px-3.5 py-2 bg-[#FFFBEB] border-b border-[#FDE68A]/70 flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                              <span>ข้อสังเกตผู้สอบบัญชี</span>
                            </span>
                            {externalData && obsSourceOk && (
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-sm border ${
                                  obsHasIssues
                                    ? "bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40"
                                    : "bg-white text-[#15803D] border-[#BBF7D0]"
                                }`}
                              >
                                {obsHasIssues
                                  ? `พบ ${obsRecords.reduce((acc, rec) => acc + rec.issues.length, 0)} ประเด็น`
                                  : "ไม่มีข้อสังเกต"}
                              </span>
                            )}
                          </div>

                          <div className="p-3.5 bg-white text-xs space-y-2.5">
                            {!externalData && isLoadingExternal ? (
                              <div className="flex items-center gap-2 text-[#64748B]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>กำลังตรวจสอบข้อมูลข้อสังเกต...</span>
                              </div>
                            ) : !obsSourceOk ? (
                              <div className="text-[#B45309]">
                                ไม่สามารถดึงข้อมูลจากแหล่งข้อสังเกตผู้สอบบัญชีได้ในขณะนี้
                                {externalData?.sources.observationsError ? ` (${externalData.sources.observationsError})` : ""}
                              </div>
                            ) : obsRecords.length === 0 ? (
                              <div data-pdf-sub-block="item" className="flex items-center gap-1.5 text-[#15803D] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>ไม่มีข้อสังเกต</span>
                              </div>
                            ) : !obsHasIssues ? (
                              <div data-pdf-sub-block="item" className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5 text-[#15803D] font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>ไม่มีข้อสังเกต</span>
                                  {obsRecords[0]?.status && (
                                    <span className={`ml-1 px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getObsStatusBadgeClass(obsRecords[0].status)}`}>
                                      {obsRecords[0].status}
                                    </span>
                                  )}
                                </div>
                                {obsRecords.map((rec) =>
                                  rec.groupNotification ? (
                                    <p key={rec.id} className="text-[#475569] leading-relaxed pl-5 whitespace-pre-line break-words">
                                      หมายเหตุ: {rec.groupNotification}
                                    </p>
                                  ) : null
                                )}
                              </div>
                            ) : (
                              obsRecords.map((rec) => (
                                <div key={rec.id} className="space-y-2.5">
                                  {/* Record Meta */}
                                  <div data-pdf-sub-block="item" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[#334155]">
                                    {rec.status && (
                                      <span className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getObsStatusBadgeClass(rec.status)}`}>
                                        {rec.status}
                                      </span>
                                    )}
                                    {rec.receivedDate && (
                                      <span>วันที่รับแจ้ง: <strong className="text-[#0F172A]">{rec.receivedDate}</strong></span>
                                    )}
                                    {rec.daysCount && !isResolvedObservation(rec.status) && (
                                      <span>ระยะเวลา: <strong className="text-[#B45309]">{rec.daysCount}</strong></span>
                                    )}
                                    {rec.receivedFixDate && (
                                      <span>แก้ไขแล้วเสร็จ: <strong className="text-[#15803D]">{rec.receivedFixDate}</strong></span>
                                    )}
                                    {rec.officer && (
                                      <span>ผู้รับผิดชอบ: <strong className="text-[#0F172A]">{rec.officer}</strong></span>
                                    )}
                                  </div>

                                  {/* Issues List */}
                                  <div className="space-y-2">
                                    {rec.issues.map((issue) => {
                                      const issueLinks = issue.links ?? [];
                                      const hasLinks = issueLinks.length > 0;
                                      if (hasLinks) {
                                        return (
                                          <button
                                            key={`${rec.id}-${issue.issueNumber}`}
                                            type="button"
                                            onClick={() => {
                                              setIsPreviewLoading(true);
                                              setPreviewDoc({
                                                cooperative: r.cooperativeName,
                                                title: `ประเด็น ${issue.issueNumber}: ${issue.issueName}`,
                                                links: issueLinks,
                                                activeIndex: 0,
                                              });
                                            }}
                                            data-pdf-sub-block="item"
                                            className="modal-print-avoid-break w-full text-left p-2.5 sm:p-3 rounded-md bg-[#FFFBEB]/60 hover:bg-[#FEF3C7]/90 active:bg-[#FEF3C7] border border-[#FDE68A] hover:border-[#F59E0B] space-y-1.5 transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                                          >
                                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-2">
                                              <span className="font-bold text-[#92400E] group-hover:underline">
                                                ประเด็น {issue.issueNumber}: {issue.issueName}
                                              </span>
                                              <span className="no-print inline-flex items-center self-start gap-1 px-2 py-0.5 text-[10.5px] font-semibold text-[#92400E] bg-white border border-[#F59E0B]/60 rounded-sm shrink-0 whitespace-nowrap shadow-2xs">
                                                <FileText className="w-3 h-3 shrink-0" />
                                                <span>
                                                  {issueLinks.length > 1
                                                    ? `เปิดไฟล์ PDF (${issueLinks.length} ไฟล์)`
                                                    : "เปิดไฟล์ PDF"}
                                                </span>
                                              </span>
                                            </div>
                                            {issue.description && (
                                              <p className="text-[#1E293B] leading-relaxed whitespace-pre-line">
                                                {cleanMultilineText(issue.description)}
                                              </p>
                                            )}
                                          </button>
                                        );
                                      }
                                      return (
                                        <div
                                          key={`${rec.id}-${issue.issueNumber}`}
                                          data-pdf-sub-block="item"
                                          className="modal-print-avoid-break p-2.5 sm:p-3 rounded-md bg-[#FFFBEB]/60 border border-[#FDE68A] space-y-1.5"
                                        >
                                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 sm:gap-2">
                                            <span className="font-bold text-[#92400E]">
                                              ประเด็น {issue.issueNumber}: {issue.issueName}
                                            </span>
                                            <span className="text-[10.5px] text-[#94A3B8] shrink-0 whitespace-nowrap">
                                              ไม่มีไฟล์เอกสารแนบ
                                            </span>
                                          </div>
                                          {issue.description && (
                                            <p className="text-[#1E293B] leading-relaxed whitespace-pre-line">
                                              {cleanMultilineText(issue.description)}
                                            </p>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {rec.action && (
                                    <div data-pdf-sub-block="item" className="text-[#475569] whitespace-pre-line break-words">
                                      <span className="font-semibold text-[#334155]">การดำเนินการ:</span> {rec.action}
                                    </div>
                                  )}
                                  {rec.fixNote && (
                                    <div data-pdf-sub-block="item" className="text-[#475569] whitespace-pre-line break-words">
                                      <span className="font-semibold text-[#334155]">ผลการแก้ไข:</span> {rec.fixNote}
                                    </div>
                                  )}
                                  {rec.groupNotification && (
                                    <div data-pdf-sub-block="item" className="text-[#475569] whitespace-pre-line break-words">
                                      <span className="font-semibold text-[#334155]">แจ้งกลุ่มส่งเสริมฯ:</span> {rec.groupNotification}
                                    </div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        {/* 2) ข้อบกพร่องสหกรณ์ (audit-coop data) */}
                        <div className="rounded-md border border-[#E2E8F0] overflow-hidden">
                          <div
                            data-pdf-sub-block="sub-head"
                            data-pdf-keep-next="true"
                            data-pdf-gap-before="2.5"
                            className="px-3.5 py-2 bg-[#FEF2F2] border-b border-[#FECACA]/80 flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                              <Scale className="w-3.5 h-3.5 shrink-0" />
                              <span>ข้อบกพร่องสหกรณ์ (คำสั่งทางปกครอง)</span>
                            </span>
                            {externalData && defSourceOk && (
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-sm border ${
                                  defRecords.length > 0
                                    ? "bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]"
                                    : "bg-white text-[#15803D] border-[#BBF7D0]"
                                }`}
                              >
                                {defRecords.length > 0
                                  ? `พบ ${defRecords.length} รายการ`
                                  : "ไม่มีข้อบกพร่อง"}
                              </span>
                            )}
                          </div>

                          <div className="p-3.5 bg-white text-xs space-y-3">
                            {!externalData && isLoadingExternal ? (
                              <div className="flex items-center gap-2 text-[#64748B]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>กำลังตรวจสอบข้อมูลข้อบกพร่อง...</span>
                              </div>
                            ) : !defSourceOk ? (
                              <div className="text-[#B91C1C]">
                                ไม่สามารถดึงข้อมูลจากแหล่งข้อบกพร่องสหกรณ์ได้ในขณะนี้
                                {externalData?.sources.deficienciesError ? ` (${externalData.sources.deficienciesError})` : ""}
                              </div>
                            ) : defRecords.length === 0 ? (
                              <div data-pdf-sub-block="item" className="flex items-center gap-1.5 text-[#15803D] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>ไม่มีข้อบกพร่อง</span>
                              </div>
                            ) : (
                              defRecords.map((def, idx) => (
                                <div
                                  key={`${def.no}-${def.orderNo}-${idx}`}
                                  data-pdf-sub-block="item"
                                  className="modal-print-avoid-break p-3 rounded-md bg-[#FEF2F2]/50 border border-[#FECACA] space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="font-bold text-[#991B1B] text-[13px]">
                                      {def.caseDescription || "คำสั่งแก้ไขข้อบกพร่อง"}
                                    </div>
                                    {def.status && (
                                      <span className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold shrink-0 ${getDeficiencyStatusBadgeClass(def.status)}`}>
                                        {def.status}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#475569]">
                                    {def.fiscalYear && (
                                      <span>ปีงบประมาณ: <strong className="text-[#0F172A]">{def.fiscalYear}</strong></span>
                                    )}
                                    {def.orderNo && def.orderNo !== "-" && (
                                      <span>เลขที่คำสั่ง: <strong className="text-[#0F172A]">{def.orderNo}</strong></span>
                                    )}
                                    {def.orderDate && (
                                      <span>วันที่สั่งการ: <strong className="text-[#0F172A]">{def.orderDate}</strong></span>
                                    )}
                                  </div>

                                  {def.remark && (
                                    <div className="text-[#1E293B] leading-relaxed whitespace-pre-line pt-1 border-t border-[#FECACA]/60">
                                      <span className="font-semibold text-[#7F1D1D]">รายละเอียด: </span>
                                      {cleanMultilineText(def.remark)}
                                    </div>
                                  )}

                                  {def.extras.length > 0 && (
                                    <div className="space-y-1.5 pt-1.5 border-t border-[#FECACA]/60">
                                      {def.extras.map((ext, eIdx) => (
                                        <div key={eIdx} className="text-[#334155] leading-relaxed whitespace-pre-line">
                                          <span className="font-semibold text-[#7F1D1D]">{ext.label}: </span>
                                          {cleanMultilineText(ext.value)}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="no-print px-4 py-3 sm:px-6 sm:py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2 shrink-0">
          {pdfError && (
            <div className="px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {pdfError}
            </div>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={isExportingPdf}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors cursor-pointer shadow-xs disabled:opacity-60"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#FCD34D] shrink-0" />
                ) : (
                  <Download className="w-4 h-4 text-[#FCD34D] shrink-0" />
                )}
                <span>{isExportingPdf ? "กำลังสร้างไฟล์ PDF..." : "ออกรายงาน PDF"}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintReport}
                disabled={isExportingPdf}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>สั่งพิมพ์</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-[38px] text-xs sm:text-sm font-semibold text-[#334155] bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>

      <PdfPrintPreviewOverlay preview={printPreview} onClose={closePrintPreview} />

      {/* Responsive Inline PDF / Document Preview Modal (All Devices) */}
      {previewDoc && (() => {
        const activeLink = previewDoc.links[previewDoc.activeIndex];
        const directViewUrl = getDirectPdfUrl(activeLink, false);
        const directDownloadUrl = getDirectPdfUrl(activeLink, true);
        const embedUrl = getDocumentPreviewUrl(activeLink);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-preview-title"
            className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/75 backdrop-blur-2xs"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewDoc(null);
            }}
          >
            <div
              className="bg-white sm:border sm:border-[#CBD5E1] rounded-none sm:rounded-xl shadow-2xl w-full sm:max-w-5xl h-[100dvh] sm:h-[88dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Preview Header */}
              <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 bg-[#172554] text-white flex items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-5 h-5 text-[#FCD34D] shrink-0" />
                  <div className="min-w-0">
                    <h3 id="pdf-preview-title" className="text-xs sm:text-base font-bold truncate">
                      {previewDoc.title}
                    </h3>
                    <p className="text-[11px] text-[#CBD5E1] truncate">
                      {previewDoc.cooperative}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <a
                    href={directDownloadUrl}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>ดาวน์โหลด</span>
                  </a>
                  <a
                    href={directViewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold text-[#172554] bg-[#FCD34D] hover:bg-[#FDE047] rounded-md transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>เปิดเต็มจอ</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    aria-label="ปิดหน้าต่างเอกสาร"
                    className="p-2 text-slate-200 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Mobile Action Bar (thumb-friendly native PDF open/download for iOS & Android) */}
              <div className="sm:hidden px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-2 gap-2 shrink-0">
                <a
                  href={directViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-bold text-[#172554] bg-[#FCD34D] active:bg-[#FDE047] rounded-md transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>เปิดเต็มจอ</span>
                </a>
                <a
                  href={directDownloadUrl}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-bold text-white bg-[#1E3A8A] active:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>ดาวน์โหลด PDF</span>
                </a>
              </div>

              {/* File Switcher Tabs when multiple documents exist */}
              {previewDoc.links.length > 1 && (
                <div className="px-3.5 sm:px-5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-2 overflow-x-auto shrink-0">
                  {previewDoc.links.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setIsPreviewLoading(true);
                        setPreviewDoc((prev) =>
                          prev ? { ...prev, activeIndex: idx } : null
                        );
                      }}
                      className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        previewDoc.activeIndex === idx
                          ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                          : "bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]"
                      }`}
                    >
                      เอกสารที่ {idx + 1}
                    </button>
                  ))}
                </div>
              )}

              {/* Embedded Document Viewer */}
              <div className="flex-1 bg-[#F1F5F9] relative min-h-0">
                {isPreviewLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-[#475569] pointer-events-none">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1E3A8A]" />
                    <span>กำลังโหลดไฟล์เอกสาร PDF...</span>
                  </div>
                )}
                <iframe
                  key={activeLink}
                  src={embedUrl}
                  title={previewDoc.title}
                  onLoad={() => setIsPreviewLoading(false)}
                  className="w-full h-full border-0 relative z-10"
                  allow="autoplay"
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
