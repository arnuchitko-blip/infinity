import React, { useEffect, useState } from "react";
import {
  X,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Calendar,
  Users,
  FileText,
  RefreshCw,
} from "lucide-react";
import type { FindingCategory, NormalizedInspectionRow } from "../types/inspection";
import { getTypeTheme } from "./ExecutiveCharts";
import {
  ExternalAuditPanels,
  PdfPreviewModal,
  useExternalAuditData,
  type PdfPreviewDoc,
} from "./ExternalAuditSections";

interface CooperativeDetailModalProps {
  selectedRow: NormalizedInspectionRow | null;
  allRows: NormalizedInspectionRow[];
  onSelectRow: (row: NormalizedInspectionRow) => void;
  onClose: () => void;
}

const FINDING_LABELS: Record<FindingCategory, string> = {
  normal: "ปกติ / ไม่พบข้อสังเกต",
  observation: "พบข้อสังเกต",
  critical: "พบข้อสังเกตสำคัญ",
  uninspected: "รอดำเนินการตามแผน",
};

export const CooperativeDetailModal: React.FC<CooperativeDetailModalProps> = ({
  selectedRow,
  allRows,
  onSelectRow,
  onClose,
}) => {
  const [previewDoc, setPreviewDoc] = useState<PdfPreviewDoc | null>(null);
  const showExternalAudit =
    selectedRow?.inspectionType === "ตรวจตามคำสั่งนายทะเบียนสหกรณ์" ||
    selectedRow?.inspectionType === "ตรวจสอบโดยทีมระดับจังหวัด";
  const {
    data: externalAuditData,
    isLoading: isLoadingExternalAudit,
    error: externalAuditError,
    reload: reloadExternalAudit,
  } = useExternalAuditData(Boolean(selectedRow && showExternalAudit));

  useEffect(() => {
    if (!selectedRow) {
      setPreviewDoc(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (previewDoc) {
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
  }, [selectedRow, onClose, previewDoc]);

  if (!selectedRow) return null;

  const theme = getTypeTheme(selectedRow.inspectionType);
  const relatedRows = allRows.filter(
    (r) => r.cooperativeName === selectedRow.cooperativeName
  );
  const findingLabel =
    selectedRow.findingRaw !== "-"
      ? selectedRow.findingRaw
      : FINDING_LABELS[selectedRow.findingCategory];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 backdrop-blur-[1px] p-4 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coop-detail-title"
    >
      <div
        className={`w-full ${showExternalAudit ? "max-w-3xl" : "max-w-2xl"} max-h-[90dvh] bg-white border border-[#E2E8F0] border-t-4 ${theme.topBorder} rounded-lg shadow-xl flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span>{selectedRow.area}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${theme.accentText}`}>
                {selectedRow.inspectionType}
              </span>
            </div>
            <h2
              id="coop-detail-title"
              className="text-lg font-bold text-[#0F172A] leading-snug break-words"
            >
              {selectedRow.cooperativeName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างรายละเอียด"
            className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-type switcher if cooperative appears under multiple inspection types */}
        {relatedRows.length > 1 && (
          <div className="px-6 py-3 bg-[#F1F5F9] border-b border-[#E2E8F0] flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#475569] mr-1">
              พบใน {relatedRows.length} ประเภทการตรวจ:
            </span>
            {relatedRows.map((rel) => {
              const relTheme = getTypeTheme(rel.inspectionType);
              const isCurrent = rel.id === selectedRow.id;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectRow(rel)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                    isCurrent
                      ? `${relTheme.barBg} text-white border-transparent`
                      : "bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {rel.inspectionType}
                </button>
              );
            })}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-[#0F172A]">
          {/* Section 1: Plan & Inspection Execution */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>ข้อมูลแผนและการเข้าตรวจ</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border border-[#E2E8F0] rounded-lg p-4 bg-[#F8FAFC]">
              <div>
                <div className="text-xs text-[#64748B]">แผน (เดือนกำหนดตรวจ)</div>
                <div className="mt-1 font-semibold text-[#0F172A] font-mono-num">
                  {selectedRow.plannedMonth && selectedRow.plannedMonth !== "-"
                    ? selectedRow.plannedMonth
                    : "ไม่ระบุ"}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#64748B]">วันที่เข้าตรวจ</div>
                <div className="mt-1 font-semibold text-[#0F172A] font-mono-num">
                  {selectedRow.inspectDate !== "-"
                    ? selectedRow.inspectDate
                    : "รอเข้าตรวจ"}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#64748B]">สถานะการดำเนินการ</div>
                <div className="mt-1 flex items-center gap-1.5 font-semibold">
                  {selectedRow.statusCategory === "completed" ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                  ) : selectedRow.statusCategory === "in_progress" ? (
                    <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  )}
                  <span
                    className={
                      selectedRow.statusCategory === "completed"
                        ? "text-[#15803D]"
                        : selectedRow.statusCategory === "in_progress"
                          ? "text-[#B45309]"
                          : "text-[#475569]"
                    }
                  >
                    {selectedRow.statusRaw}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#64748B]">ชุด / ทีมตรวจที่รับผิดชอบ</div>
                <div className="mt-1 font-semibold text-[#1E3A8A]">
                  {selectedRow.inspector}
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Findings & Observations */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>ผลการตรวจและรายละเอียดที่เกี่ยวข้อง</span>
            </h3>

            <div className="border border-[#E2E8F0] rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold">
                {selectedRow.findingCategory === "normal" && (
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                )}
                {selectedRow.findingCategory === "observation" && (
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                )}
                {selectedRow.findingCategory === "critical" && (
                  <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                )}
                {selectedRow.findingCategory === "uninspected" && (
                  <Clock className="w-4 h-4 text-[#94A3B8] shrink-0" />
                )}
                <span
                  className={
                    selectedRow.findingCategory === "critical"
                      ? "text-[#DC2626]"
                      : selectedRow.findingCategory === "observation"
                        ? "text-[#B45309]"
                        : selectedRow.findingCategory === "normal"
                          ? "text-[#15803D]"
                          : "text-[#475569]"
                  }
                >
                  {findingLabel}
                </span>
              </div>

              {selectedRow.observations && selectedRow.observations.length > 0 ? (
                <div className="pt-3 border-t border-[#F1F5F9] space-y-3">
                  <div className="text-xs font-semibold text-[#334155] mb-2">
                    ประเด็นข้อสังเกต / บันทึกการตรวจ ({selectedRow.observations.length} ประเด็น)
                  </div>
                  <div className="space-y-2.5">
                    {selectedRow.observations.map((obs, idx) => {
                      // Format sub-items like "1) ", "2) ", "3) " or " 1) ", " 2) ", " 3) " to start on a new line with indentation
                      const formattedObs = obs
                        .replace(/(\s+[123456789]\)\s+|[123456789]\)\s+)/g, "\n• ")
                        .replace(/(\s+[123456789]\.\s+)/g, "\n• ");
                      const parts = formattedObs.split("\n");

                      return (
                        <div
                          key={idx}
                          className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg p-3.5 flex items-start gap-3 shadow-2xs"
                        >
                          <span className="shrink-0 w-6 h-6 rounded-full bg-[#1E3A8A] text-white font-mono-num text-xs font-bold flex items-center justify-center mt-0.5">
                            {idx + 1}
                          </span>
                          <div className="text-xs sm:text-sm text-[#0F172A] leading-relaxed break-words flex-1 space-y-1">
                            {parts.map((p, pIdx) => (
                              <div
                                key={pIdx}
                                className={pIdx > 0 ? "pl-4 text-slate-700 font-normal mt-1" : ""}
                              >
                                {p}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {selectedRow.attachmentLink && (
                    <div className="pt-2">
                      <a
                        href={selectedRow.attachmentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md transition-colors shadow-xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#FCD34D]" />
                        <span>หนังสือแจ้งสหกรณ์แก้ไขข้อสังเกต</span>
                        <span className="text-[10px] text-[#93C5FD]">↗</span>
                      </a>
                    </div>
                  )}
                </div>
              ) : selectedRow.notes ? (
                <div className="pt-3 border-t border-[#F1F5F9] space-y-3 text-xs text-[#334155] leading-relaxed">
                  <div>{selectedRow.notes}</div>
                  {selectedRow.attachmentLink && (
                    <div className="pt-1">
                      <a
                        href={selectedRow.attachmentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md transition-colors shadow-xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#FCD34D]" />
                        <span>หนังสือแจ้งสหกรณ์แก้ไขข้อสังเกต</span>
                        <span className="text-[10px] text-[#93C5FD]">↗</span>
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="pt-3 border-t border-[#F1F5F9] text-xs text-[#64748B] space-y-3">
                  <div>
                    {selectedRow.statusCategory === "completed"
                      ? "ดำเนินการเข้าตรวจเรียบร้อยแล้ว ยังไม่มีบันทึกข้อสังเกตเพิ่มเติม"
                      : "อยู่ระหว่างรอดำเนินการเข้าตรวจตามแผนที่กำหนด"}
                  </div>
                  {selectedRow.attachmentLink && (
                    <div className="pt-1">
                      <a
                        href={selectedRow.attachmentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md transition-colors shadow-xs"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#FCD34D]" />
                        <span>หนังสือแจ้งสหกรณ์แก้ไขข้อสังเกต</span>
                        <span className="text-[10px] text-[#93C5FD]">↗</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {showExternalAudit && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  <span>ข้อมูลข้อสังเกตผู้สอบบัญชี และคำสั่งแก้ไขข้อบกพร่อง</span>
                </h3>
                <button
                  type="button"
                  onClick={() => void reloadExternalAudit(true)}
                  disabled={isLoadingExternalAudit}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] border border-[#CBD5E1] rounded-sm cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${isLoadingExternalAudit ? "animate-spin" : ""}`}
                  />
                  <span>รีเฟรช</span>
                </button>
              </div>
              {externalAuditError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
                  ไม่สามารถโหลดข้อมูลได้: {externalAuditError}
                </div>
              )}
              <ExternalAuditPanels
                cooperativeName={selectedRow.cooperativeName}
                externalData={externalAuditData}
                isLoading={isLoadingExternalAudit}
                onOpenPdf={setPreviewDoc}
              />
            </section>
          )}

          {/* Section 3: Full Inspection Team Roster */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-[#475569] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>รายชื่อคณะผู้ตรวจการสหกรณ์ ({selectedRow.inspector})</span>
            </h3>

            {selectedRow.teamMembers && selectedRow.teamMembers.length > 0 ? (
              <div className="border border-[#E2E8F0] rounded-lg overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                      <th className="py-2.5 px-3 text-center w-12">ลำดับ</th>
                      <th className="py-2.5 px-3 text-left">ชื่อ - สกุล</th>
                      <th className="py-2.5 px-3 text-left">ตำแหน่งในคณะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {selectedRow.teamMembers.map((member, idx) => (
                      <tr key={`${member.name}-${idx}`}>
                        <td className="py-2.5 px-3 text-center text-[#64748B] font-mono-num">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                          {member.name}
                        </td>
                        <td className="py-2.5 px-3 text-[#475569]">{member.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="border border-[#E2E8F0] rounded-lg p-4 text-xs text-[#64748B] bg-[#F8FAFC]">
                {selectedRow.inspector !== "-"
                  ? `รับผิดชอบโดย ${selectedRow.inspector} (ไม่มีรายชื่อคณะผู้ตรวจย่อยในทะเบียนทีมตรวจ)`
                  : "ยังไม่ได้ระบุคณะผู้ตรวจการสหกรณ์"}
              </div>
            )}
          </section>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>

      <PdfPreviewModal
        previewDoc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onSelectIndex={(idx) =>
          setPreviewDoc((prev) => (prev ? { ...prev, activeIndex: idx } : null))
        }
      />
    </div>
  );
};
