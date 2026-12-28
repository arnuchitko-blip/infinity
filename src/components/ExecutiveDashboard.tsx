import React, { useEffect, useMemo, useState } from "react";
import {
  Printer,
  RefreshCw,
  Download,
  AlertCircle,
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  Users,
  FileText,
} from "lucide-react";
import type {
  ExecutiveBrief,
  NormalizedInspectionRow,
  SpreadsheetDocument,
} from "../types/inspection";
import {
  DEFAULT_SPREADSHEET_URL,
  fetchPublicSpreadsheet,
} from "../lib/spreadsheetService";
import {
  buildInspectionAnalytics,
  detectColumnMappingHeuristic,
  isMultiSectionCooperativeWorkbook,
  parseCooperativeWorkbook,
} from "../lib/inspectionParser";
import {
  ByTypeTab,
  OverviewTab,
  ScheduleTab,
  SummaryTab,
  TeamsTab,
  type DashboardTabId,
} from "./DashboardTabs";
import { CooperativeDetailModal } from "./CooperativeDetailModal";
import { TeamDetailModal } from "./TeamDetailModal";

const TAB_ITEMS: Array<{
  id: DashboardTabId;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: "overview",
    label: "ภาพรวม",
    subtitle: "สรุปผลการดำเนินงานภาพรวมและร้อยละความก้าวหน้าทั้ง 3 ประเภท",
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: "by-type",
    label: "แยกประเภทการตรวจ",
    subtitle: "รายการแผน ผล การเข้าตรวจ ทีมตรวจ และข้อสังเกตแยกแต่ละประเภท",
    icon: <ClipboardList className="w-4 h-4 shrink-0" />,
  },
  {
    id: "schedule",
    label: "แผนรายเดือน",
    subtitle: "ปฏิทินกำหนดการตรวจและผลการเข้าตรวจรายเดือน (ต.ค.69 – ก.ย.70)",
    icon: <CalendarDays className="w-4 h-4 shrink-0" />,
  },
  {
    id: "teams",
    label: "ทีมตรวจ",
    subtitle: "ภาระงานความคืบหน้าและรายชื่อคณะผู้ตรวจการสหกรณ์ (ทีมที่ 1 – 7)",
    icon: <Users className="w-4 h-4 shrink-0" />,
  },
  {
    id: "summary",
    label: "สรุปผู้บริหาร",
    subtitle: "สรุปผลการตรวจ ประเด็นข้อสังเกต และบันทึกสรุปสำหรับผู้บริหาร",
    icon: <FileText className="w-4 h-4 shrink-0" />,
  },
];

export const ExecutiveDashboard: React.FC = () => {
  const [doc, setDoc] = useState<SpreadsheetDocument | null>(null);
  const [isLoadingSheet, setIsLoadingSheet] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTabId>("overview");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedCoopRow, setSelectedCoopRow] =
    useState<NormalizedInspectionRow | null>(null);
  const [selectedTeamModal, setSelectedTeamModal] = useState<string | null>(null);

  const [brief, setBrief] = useState<ExecutiveBrief | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const loadSpreadsheet = async () => {
    setIsLoadingSheet(true);
    setLoadError(null);
    try {
      const loaded = await fetchPublicSpreadsheet(DEFAULT_SPREADSHEET_URL);
      setDoc(loaded);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "ไม่สามารถโหลดข้อมูลรายงานได้"
      );
    } finally {
      setIsLoadingSheet(false);
    }
  };

  useEffect(() => {
    void loadSpreadsheet();
  }, []);

  const analytics = useMemo(() => {
    if (!doc) return null;
    if (isMultiSectionCooperativeWorkbook(doc)) {
      const wbAnalytics = parseCooperativeWorkbook(doc);
      if (wbAnalytics) return wbAnalytics;
    }
    const firstSheet = doc.sheets.find((s) => s.rows.length > 1) ?? doc.sheets[0];
    if (!firstSheet) return null;
    const mapping = detectColumnMappingHeuristic(firstSheet.rows);
    return buildInspectionAnalytics(firstSheet.rows, mapping);
  }, [doc]);

  const handleGenerateBrief = async () => {
    if (!analytics || !doc) return;
    setIsGeneratingBrief(true);
    setBriefError(null);
    try {
      const sampleFindings = analytics.rows
        .filter(
          (r) =>
            r.findingCategory === "critical" ||
            r.findingCategory === "observation" ||
            r.statusCategory === "completed" ||
            r.statusCategory === "in_progress"
        )
        .slice(0, 15)
        .map((r) => ({
          cooperative: r.cooperativeName,
          typeName: r.inspectionType,
          finding: r.findingRaw,
          notes: r.notes || r.statusRaw,
        }));

      const res = await fetch("/api/ai/executive-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: doc.name,
          sheetName: "รายงานสรุปแยก 3 ประเภทการตรวจ",
          totals: analytics.totals,
          byType: analytics.byType,
          findingsBreakdown: analytics.findingsBreakdown,
          sampleFindings,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "ไม่สามารถสร้างบันทึกสรุปผู้บริหารได้");
      }
      setBrief(json as ExecutiveBrief);
    } catch (err) {
      setBriefError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างบันทึกสรุปผู้บริหาร"
      );
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const handleExportCsv = () => {
    if (!analytics) return;
    const exportRows =
      activeTab === "by-type" && selectedType !== "all"
        ? analytics.rows.filter((r) => r.inspectionType === selectedType)
        : analytics.rows;

    const headers = [
      "ลำดับ",
      "ประเภทการตรวจ",
      "ชื่อสหกรณ์",
      "แผน (เดือน)",
      "ผล (สถานะดำเนินการ)",
      "การเข้าตรวจ (วันที่)",
      "ทีมตรวจ",
      "รายชื่อผู้ตรวจ",
      "ผลการตรวจ",
      "รายละเอียด/ข้อสังเกต",
    ];
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const csvLines = [
      headers.map(escapeCsv).join(","),
      ...exportRows.map((row, idx) =>
        [
          idx + 1,
          row.inspectionType,
          row.cooperativeName,
          row.plannedMonth || "-",
          row.statusRaw,
          row.inspectDate,
          row.inspector,
          row.teamMembers?.map((m) => `${m.name} (${m.role})`).join("; ") || "-",
          row.findingRaw,
          row.notes,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `รายงานผลการตรวจการสหกรณ์.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleNavigateType = (typeName: string) => {
    setSelectedType(typeName);
    setActiveTab("by-type");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNavigateTab = (tab: DashboardTabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentTabMeta = TAB_ITEMS.find((t) => t.id === activeTab) ?? TAB_ITEMS[0];

  const formattedDate = new Intl.DateTimeFormat("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] text-[#0F172A] overflow-x-clip">
      {/* Subtle Phrae Province Scenic Background (Left & Right Edges) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none no-print fixed inset-0 z-0 overflow-hidden"
      >
        {/* Left Edge: Phra That Cho Hae & Misty Mountains */}
        <div className="absolute bottom-0 left-0 w-[62vw] sm:w-[46vw] xl:w-[42vw] max-w-[680px]">
          <img
            src="/assets/bg/phrae-left.jpg"
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="w-full h-auto block object-contain object-left-bottom opacity-35 sm:opacity-45 xl:opacity-55 mix-blend-multiply"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-[#F8FAFC]" />
          <div className="absolute inset-0 bg-gradient-to-l from-[#F8FAFC] via-transparent to-transparent" />
        </div>

        {/* Right Edge: Phae Mueang Phi & Lanna Architecture */}
        <div className="absolute bottom-0 right-0 w-[62vw] sm:w-[46vw] xl:w-[42vw] max-w-[680px]">
          <img
            src="/assets/bg/phrae-right.jpg"
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="w-full h-auto block object-contain object-right-bottom opacity-35 sm:opacity-45 xl:opacity-55 mix-blend-multiply"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-[#F8FAFC]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F8FAFC] via-transparent to-transparent" />
        </div>
      </div>

      {/* Top Bar Contract: 3 zones (Brand — 5 Single-line Nav Tabs — 1 Primary Action) */}
      <header className="sticky top-0 z-30 bg-[#172554] text-[#F8FAFC] border-b border-[#1E3A8A] shadow-xs no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 xl:gap-6">
          <button
            type="button"
            onClick={() => handleNavigateTab("overview")}
            className="flex items-center gap-3 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] rounded-md cursor-pointer"
          >
            <img
              src="/assets/aistudio/image_d1067c70.png"
              alt="ตรากรมส่งเสริมสหกรณ์"
              className="h-11 w-11 shrink-0 rounded-full object-contain shadow-xs"
            />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold tracking-tight text-white leading-snug">
                แผนตรวจการสหกรณ์ ประจำปี พ.ศ. 2570
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-[#CBD5E1] leading-tight mt-0.5">
                สำนักงานสหกรณ์จังหวัดแพร่ โดยกลุ่มตรวจการสหกรณ์
              </div>
            </div>
          </button>

          <nav
            aria-label="เมนูหลัก"
            className="hidden lg:flex items-center gap-1 xl:gap-1.5 text-sm font-semibold"
          >
            {TAB_ITEMS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavigateTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3 xl:px-4 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                    isActive
                      ? "bg-[#1E3A8A] text-[#FCD34D] font-bold border border-[#F59E0B]/40 shadow-xs"
                      : "text-[#E2E8F0] hover:bg-[#1E3A8A]/80 hover:text-white"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#0F172A] bg-[#F59E0B] hover:bg-[#FBBF24] rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Printer className="w-4 h-4" />
              <span>พิมพ์รายงาน</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Horizontal Tab Strip */}
        <div className="lg:hidden border-t border-[#1E3A8A] px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
          {TAB_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigateTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? "bg-[#1E3A8A] text-[#FCD34D] font-bold border border-[#F59E0B]/40"
                    : "text-[#E2E8F0] hover:bg-[#1E3A8A]/80 hover:text-white"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-7 print:max-w-none print:px-0 print:py-0 print:space-y-4">
        {/* Print-only Official Report Masthead */}
        <div className="hidden print:flex items-center justify-between gap-4 pb-3 border-b-2 border-[#172554]">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/image_d1067c70.png"
              alt="ตรากรมส่งเสริมสหกรณ์"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div>
              <div className="text-sm font-bold text-[#172554]">
                แผนตรวจการสหกรณ์ ประจำปี พ.ศ. 2570
              </div>
              <div className="text-xs text-[#475569]">
                สำนักงานสหกรณ์จังหวัดแพร่ โดยกลุ่มตรวจการสหกรณ์
              </div>
            </div>
          </div>
          <div className="text-right text-[11px] text-[#475569]">
            <div>รายงานสรุปผลการดำเนินงาน</div>
            <div>พิมพ์ ณ วันที่ {formattedDate}</div>
          </div>
        </div>

        {/* Contextual Page Header for Current Tab */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] pb-5 print:pb-2.5">
          <div className="space-y-1.5 print:space-y-0.5">
            <p className="text-sm font-semibold text-[#1E3A8A] print:hidden">
              {analytics?.organizationName || "สำนักงานสหกรณ์จังหวัดแพร่"}
            </p>
            <h1 className="text-2xl sm:text-3xl print:text-xl font-bold text-[#0F172A] tracking-tight text-balance">
              {activeTab === "overview"
                ? "ภาพรวมแผนการตรวจการสหกรณ์"
                : currentTabMeta.label}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs print:text-[11px] text-[#64748B]">
              <span>ปีงบประมาณ พ.ศ. 2570</span>
              <span aria-hidden="true">·</span>
              <span>{currentTabMeta.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>ข้อมูล ณ วันที่ {formattedDate}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => void loadSpreadsheet()}
              disabled={isLoadingSheet}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] border border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSheet ? "animate-spin" : ""}`} />
              <span>ซิงก์ข้อมูลล่าสุด</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!analytics}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F1F5F9] border border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap disabled:opacity-50 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ส่งออก CSV</span>
            </button>
          </div>
        </section>

        {/* Error State */}
        {loadError && (
          <div
            role="alert"
            className="bg-white border border-[#FECACA] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#991B1B]">
                  ไม่สามารถโหลดข้อมูลรายงานล่าสุดได้
                </h2>
                <p className="text-sm text-[#B91C1C]">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSpreadsheet()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md whitespace-nowrap shrink-0"
            >
              ลองใหม่อีกครั้ง
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoadingSheet && (
          <div className="space-y-6" aria-busy="true">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4 animate-pulse"
                >
                  <div className="h-3 w-24 bg-[#E2E8F0] rounded-sm" />
                  <div className="h-5 w-48 bg-[#E2E8F0] rounded-sm" />
                  <div className="h-2.5 w-full bg-[#F1F5F9] rounded-sm" />
                  <div className="h-12 w-full bg-[#F8FAFC] rounded-sm" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 h-60 animate-pulse" />
              <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 h-60 animate-pulse" />
            </div>
          </div>
        )}

        {/* Active Tab View */}
        {!isLoadingSheet && analytics && analytics.rows.length > 0 && (
          <>
            {activeTab === "overview" && (
              <OverviewTab
                analytics={analytics}
                onNavigateType={handleNavigateType}
                onNavigateTab={handleNavigateTab}
              />
            )}

            {activeTab === "by-type" && (
              <ByTypeTab
                analytics={analytics}
                selectedType={selectedType}
                onSelectType={setSelectedType}
                onSelectCooperative={setSelectedCoopRow}
              />
            )}

            {activeTab === "schedule" && (
              <ScheduleTab
                analytics={analytics}
                onSelectCooperative={setSelectedCoopRow}
                onSelectTeam={setSelectedTeamModal}
              />
            )}

            {activeTab === "teams" && (
              <TeamsTab
                analytics={analytics}
                onSelectCooperative={setSelectedCoopRow}
                onSelectTeam={setSelectedTeamModal}
              />
            )}

            {activeTab === "summary" && (
              <SummaryTab
                analytics={analytics}
                brief={brief}
                isGeneratingBrief={isGeneratingBrief}
                briefError={briefError}
                onGenerateBrief={handleGenerateBrief}
                onSelectCooperative={setSelectedCoopRow}
              />
            )}
          </>
        )}
      </main>

      <CooperativeDetailModal
        selectedRow={selectedCoopRow}
        allRows={analytics?.rows ?? []}
        onSelectRow={setSelectedCoopRow}
        onClose={() => setSelectedCoopRow(null)}
      />

      <TeamDetailModal
        teamName={selectedTeamModal}
        analytics={analytics}
        onClose={() => setSelectedTeamModal(null)}
        onSelectCooperative={setSelectedCoopRow}
      />
    </div>
  );
};
