import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Scale,
  X,
} from "lucide-react";
import type {
  ExternalAuditDataResponse,
  ExternalDeficiencyRecord,
  ExternalObservationRecord,
} from "../types/inspection";

export interface PdfPreviewDoc {
  cooperative: string;
  title: string;
  links: string[];
  activeIndex: number;
}

let sharedExternalAuditCache: ExternalAuditDataResponse | null = null;

const COOP_NAME_ALIASES: Record<string, string> = {
  "สหกรณ์ออมทรัพย์พนักงานยาสูบ": "สหกรณ์ออมทรัพย์พนักงานยาสูบแพร่",
};

export function normalizeCoopName(name: string): string {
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

export function matchCoopName(a: string, b: string): boolean {
  if (!a || !b) return false;
  const na = normalizeCoopName(a);
  const nb = normalizeCoopName(b);
  if (na === nb) return true;
  const la = normalizeCoopNameLoose(a);
  const lb = normalizeCoopNameLoose(b);
  return la.length > 0 && la === lb;
}

export function hasActiveObservation(records: ExternalObservationRecord[]): boolean {
  return records.some((rec) => !rec.noObservation && rec.issues.length > 0);
}

function cleanMultilineText(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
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

function isResolvedObservation(status: string): boolean {
  return status.includes("แล้วเสร็จ") || status.includes("แก้ไขแล้ว");
}

function getObsStatusBadgeClass(status: string): string {
  if (status.includes("แก้ไขแล้วเสร็จ")) return "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]";
  if (status.includes("อยู่ระหว่าง")) return "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]";
  if (status.includes("ไม่มี")) return "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]";
  return "bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]";
}

function getDeficiencyStatusBadgeClass(status: string): string {
  if (
    status.includes("ยุติ") ||
    status.includes("เรียบร้อย") ||
    (status.includes("แล้วเสร็จ") && !status.includes("ติดตาม"))
  ) {
    return "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]";
  }
  if (status.includes("ต้องติดตาม")) return "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]";
  return "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]";
}

export function useExternalAuditData(enabled: boolean) {
  const [data, setData] = useState<ExternalAuditDataResponse | null>(
    sharedExternalAuditCache
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = forceRefresh
        ? "/api/external/audit-data?refresh=1"
        : "/api/external/audit-data";
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error(`ไม่สามารถดึงข้อมูลได้ (HTTP ${resp.status})`);
      }
      const json = (await resp.json()) as ExternalAuditDataResponse;
      if (json.sources.observationsOk && json.sources.deficienciesOk) {
        sharedExternalAuditCache = json;
      }
      setData(json);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการโหลดข้อมูล";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (!sharedExternalAuditCache) {
      void load(false);
    } else if (!data) {
      setData(sharedExternalAuditCache);
    }
  }, [enabled, load, data]);

  return { data, isLoading, error, reload: load };
}

interface ExternalAuditPanelsProps {
  cooperativeName: string;
  externalData: ExternalAuditDataResponse | null;
  isLoading: boolean;
  onOpenPdf: (doc: PdfPreviewDoc) => void;
}

export const ExternalAuditPanels: React.FC<ExternalAuditPanelsProps> = ({
  cooperativeName,
  externalData,
  isLoading,
  onOpenPdf,
}) => {
  const obsRecords: ExternalObservationRecord[] = externalData
    ? externalData.observations.filter((o) => matchCoopName(o.cooperative, cooperativeName))
    : [];
  const defRecords: ExternalDeficiencyRecord[] = externalData
    ? externalData.deficiencies.filter((d) => matchCoopName(d.cooperative, cooperativeName))
    : [];
  const obsHasIssues = hasActiveObservation(obsRecords);
  const obsSourceOk = externalData?.sources.observationsOk ?? false;
  const defSourceOk = externalData?.sources.deficienciesOk ?? false;

  return (
    <div className="space-y-3">
      {/* 1) ข้อสังเกตผู้สอบบัญชี */}
      <div data-pdf-block="card" className="rounded-md border border-[#E2E8F0] overflow-hidden">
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
          {!externalData && isLoading ? (
            <div className="flex items-center gap-2 text-[#64748B]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>กำลังตรวจสอบข้อมูลข้อสังเกต...</span>
            </div>
          ) : !obsSourceOk ? (
            <div className="text-[#B45309]">
              ไม่สามารถดึงข้อมูลจากแหล่งข้อสังเกตผู้สอบบัญชีได้ในขณะนี้
              {externalData?.sources.observationsError
                ? ` (${externalData.sources.observationsError})`
                : ""}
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
                  <span
                    className={`ml-1 px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getObsStatusBadgeClass(
                      obsRecords[0].status
                    )}`}
                  >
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
                <div data-pdf-sub-block="item" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[#334155]">
                  {rec.status && (
                    <span
                      className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold ${getObsStatusBadgeClass(
                        rec.status
                      )}`}
                    >
                      {rec.status}
                    </span>
                  )}
                  {rec.receivedDate && (
                    <span>
                      วันที่รับแจ้ง: <strong className="text-[#0F172A]">{rec.receivedDate}</strong>
                    </span>
                  )}
                  {rec.daysCount && !isResolvedObservation(rec.status) && (
                    <span>
                      ระยะเวลา: <strong className="text-[#B45309]">{rec.daysCount}</strong>
                    </span>
                  )}
                  {rec.receivedFixDate && (
                    <span>
                      แก้ไขแล้วเสร็จ:{" "}
                      <strong className="text-[#15803D]">{rec.receivedFixDate}</strong>
                    </span>
                  )}
                  {rec.officer && (
                    <span>
                      ผู้รับผิดชอบ: <strong className="text-[#0F172A]">{rec.officer}</strong>
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {rec.issues.map((issue) => {
                    const issueLinks = issue.links ?? [];
                    const hasLinks = issueLinks.length > 0;
                    if (hasLinks) {
                      return (
                        <button
                          key={`${rec.id}-${issue.issueNumber}`}
                          type="button"
                          onClick={() =>
                            onOpenPdf({
                              cooperative: cooperativeName,
                              title: `ประเด็น ${issue.issueNumber}: ${issue.issueName}`,
                              links: issueLinks,
                              activeIndex: 0,
                            })
                          }
                          data-pdf-sub-block="item"
                          className="w-full text-left p-2.5 sm:p-3 rounded-md bg-[#FFFBEB]/60 hover:bg-[#FEF3C7]/90 active:bg-[#FEF3C7] border border-[#FDE68A] hover:border-[#F59E0B] space-y-1.5 transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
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
                        className="p-2.5 sm:p-3 rounded-md bg-[#FFFBEB]/60 border border-[#FDE68A] space-y-1.5"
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
                    <span className="font-semibold text-[#334155]">การดำเนินการ:</span>{" "}
                    {rec.action}
                  </div>
                )}
                {rec.fixNote && (
                  <div data-pdf-sub-block="item" className="text-[#475569] whitespace-pre-line break-words">
                    <span className="font-semibold text-[#334155]">ผลการแก้ไข:</span>{" "}
                    {rec.fixNote}
                  </div>
                )}
                {rec.groupNotification && (
                  <div data-pdf-sub-block="item" className="text-[#475569] whitespace-pre-line break-words">
                    <span className="font-semibold text-[#334155]">แจ้งกลุ่มส่งเสริมฯ:</span>{" "}
                    {rec.groupNotification}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2) ข้อบกพร่องสหกรณ์ (คำสั่งทางปกครอง) */}
      <div data-pdf-block="card" className="rounded-md border border-[#E2E8F0] overflow-hidden">
        <div
          data-pdf-sub-block="sub-head"
          data-pdf-keep-next="true"
          data-pdf-gap-before="3"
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
          {!externalData && isLoading ? (
            <div className="flex items-center gap-2 text-[#64748B]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>กำลังตรวจสอบข้อมูลข้อบกพร่อง...</span>
            </div>
          ) : !defSourceOk ? (
            <div className="text-[#B91C1C]">
              ไม่สามารถดึงข้อมูลจากแหล่งข้อบกพร่องสหกรณ์ได้ในขณะนี้
              {externalData?.sources.deficienciesError
                ? ` (${externalData.sources.deficienciesError})`
                : ""}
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
                className="p-3 rounded-md bg-[#FEF2F2]/50 border border-[#FECACA] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#991B1B] text-[13px]">
                    {def.caseDescription || "คำสั่งแก้ไขข้อบกพร่อง"}
                  </div>
                  {def.status && (
                    <span
                      className={`px-2 py-0.5 rounded-sm border text-[11px] font-semibold shrink-0 ${getDeficiencyStatusBadgeClass(
                        def.status
                      )}`}
                    >
                      {def.status}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#475569]">
                  {def.fiscalYear && (
                    <span>
                      ปีงบประมาณ: <strong className="text-[#0F172A]">{def.fiscalYear}</strong>
                    </span>
                  )}
                  {def.orderNo && def.orderNo !== "-" && (
                    <span>
                      เลขที่คำสั่ง: <strong className="text-[#0F172A]">{def.orderNo}</strong>
                    </span>
                  )}
                  {def.orderDate && (
                    <span>
                      วันที่สั่งการ: <strong className="text-[#0F172A]">{def.orderDate}</strong>
                    </span>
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
                      <div
                        key={eIdx}
                        className="text-[#334155] leading-relaxed whitespace-pre-line"
                      >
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
  );
};

interface PdfPreviewModalProps {
  previewDoc: PdfPreviewDoc | null;
  onClose: () => void;
  onSelectIndex: (idx: number) => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  previewDoc,
  onClose,
  onSelectIndex,
}) => {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
  }, [previewDoc?.links, previewDoc?.activeIndex]);

  useEffect(() => {
    if (!previewDoc) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [previewDoc, onClose]);

  if (!previewDoc) return null;

  const activeLink = previewDoc.links[previewDoc.activeIndex];
  const directViewUrl = getDirectPdfUrl(activeLink, false);
  const directDownloadUrl = getDirectPdfUrl(activeLink, true);
  const embedUrl = getDocumentPreviewUrl(activeLink);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-pdf-preview-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/75 backdrop-blur-2xs no-print"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-white sm:border sm:border-[#CBD5E1] rounded-none sm:rounded-xl shadow-2xl w-full sm:max-w-5xl h-[100dvh] sm:h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 bg-[#172554] text-white flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 text-[#FCD34D] shrink-0" />
            <div className="min-w-0">
              <h3
                id="shared-pdf-preview-title"
                className="text-xs sm:text-base font-bold truncate"
              >
                {previewDoc.title}
              </h3>
              <p className="text-[11px] text-[#CBD5E1] truncate">{previewDoc.cooperative}</p>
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
              onClick={onClose}
              aria-label="ปิดหน้าต่างเอกสาร"
              className="p-2 text-slate-200 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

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

        {previewDoc.links.length > 1 && (
          <div className="px-3.5 sm:px-5 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-2 overflow-x-auto shrink-0">
            {previewDoc.links.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectIndex(idx)}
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

        <div className="flex-1 bg-[#F1F5F9] relative min-h-0">
          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-[#475569] pointer-events-none">
              <Loader2 className="w-6 h-6 animate-spin text-[#1E3A8A]" />
              <span>กำลังโหลดไฟล์เอกสาร PDF...</span>
            </div>
          )}
          <iframe
            key={activeLink}
            src={embedUrl}
            title={previewDoc.title}
            onLoad={() => setIsLoading(false)}
            className="w-full h-full border-0 relative z-10"
            allow="autoplay"
          />
        </div>
      </div>
    </div>
  );
};
