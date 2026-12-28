import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Search,
  Sparkles,
  Loader2,
  ShieldCheck,
  Scale,
  ClipboardCheck,
  Calendar,
  Users,
  ChevronDown,
  ChevronUp,
  Eye,
  Building2,
  TrendingUp,
  RotateCcw,
  ClipboardList,
} from "lucide-react";
import type {
  ExecutiveBrief,
  FindingCategory,
  InspectionAnalytics,
  MonthlyScheduleItem,
  NormalizedInspectionRow,
} from "../types/inspection";
import {
  FindingsBreakdownChart,
  MonthlyScheduleStrip,
  getTypeTheme,
} from "./ExecutiveCharts";
import { matchCoopName } from "./ExternalAuditSections";

export type DashboardTabId = "overview" | "by-type" | "schedule" | "teams" | "summary";

const FINDING_LABELS: Record<FindingCategory, string> = {
  normal: "ปกติ / ไม่พบข้อสังเกต",
  observation: "พบข้อสังเกต",
  critical: "พบข้อสังเกตสำคัญ",
  uninspected: "รอดำเนินการตามแผน",
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  ตรวจสอบโดยทีมระดับจังหวัด: <ShieldCheck className="w-4 h-4 shrink-0" />,
  ตรวจตามคำสั่งนายทะเบียนสหกรณ์: <Scale className="w-4 h-4 shrink-0" />,
  ตรวจทานหนี้: <ClipboardCheck className="w-4 h-4 shrink-0" />,
};

const STATUS_SORT_ORDER: Record<NormalizedInspectionRow["statusCategory"], number> = {
  completed: 0,
  in_progress: 1,
  pending: 2,
};

function sortByCompletedFirst(rows: NormalizedInspectionRow[]): NormalizedInspectionRow[] {
  return [...rows].sort((a, b) => {
    const rankDiff = STATUS_SORT_ORDER[a.statusCategory] - STATUS_SORT_ORDER[b.statusCategory];
    return rankDiff !== 0 ? rankDiff : a.rowNumber - b.rowNumber;
  });
}

/* -------------------------------------------------------------------------- */
/* Tab 1: ภาพรวม (Overview)                                                    */
/* -------------------------------------------------------------------------- */
interface OverviewTabProps {
  analytics: InspectionAnalytics;
  onNavigateType: (typeName: string) => void;
  onNavigateTab: (tab: DashboardTabId) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  analytics,
  onNavigateType,
  onNavigateTab,
}) => {
  return (
    <div className="space-y-7 print:space-y-4">
      {/* 3 Colored Inspection-Type Progress Cards (Primary Overview) */}
      <section className="grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-6 print:gap-3">
        {analytics.byType.map((typeItem, idx) => {
          const theme = getTypeTheme(typeItem.typeName);
          const teamsUsed = Array.from(
            new Set(
              analytics.rows
                .filter((r) => r.inspectionType === typeItem.typeName && r.inspector !== "-")
                .map((r) => r.inspector)
            )
          );

          return (
            <div
              key={typeItem.typeName}
              className={`bg-white border border-[#E2E8F0] ${theme.topBorder} border-t-4 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between print-break-inside-avoid`}
            >
              <div className={`p-6 print:p-3.5 space-y-5 print:space-y-2.5 ${theme.headerBg} rounded-t-lg border-b ${theme.border}`}>
                <div className="flex items-start justify-between gap-4 print:gap-2">
                  <div className="space-y-1.5 print:space-y-0.5 min-w-0">
                    <div className="text-xs print:text-[11px] font-semibold text-[#475569]">
                      ประเภทที่ {idx + 1}
                    </div>
                    <h2 className={`text-base print:text-xs font-bold flex items-center gap-2 print:gap-1.5 ${theme.accentText}`}>
                      {TYPE_ICONS[typeItem.typeName]}
                      <span className="leading-snug">{typeItem.typeName}</span>
                    </h2>
                  </div>
                  <span className={`text-2xl print:text-lg font-bold font-mono-num shrink-0 px-2.5 py-1 rounded-md bg-white border ${theme.border} shadow-2xs ${theme.accentText}`}>
                    {typeItem.completionRate.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="p-6 print:p-3.5 space-y-5 print:space-y-2.5 bg-white rounded-b-lg">

                {/* Progress Bar */}
                <div className="space-y-2 print:space-y-1">
                  <div className="flex items-center justify-between text-xs print:text-[11px] text-[#64748B]">
                    <span>ความคืบหน้าการเข้าตรวจ</span>
                    <span className="font-mono-num font-semibold text-[#0F172A]">
                      {typeItem.completed.toLocaleString("th-TH")} /{" "}
                      {typeItem.target.toLocaleString("th-TH")} แห่ง
                    </span>
                  </div>
                  <div className="w-full h-2.5 print:h-2 bg-[#F1F5F9] rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${theme.barBg} transition-all duration-300`}
                      style={{ width: `${Math.min(100, typeItem.completionRate)}%` }}
                    />
                  </div>
                </div>

                {/* Flat Hairline Metrics */}
                <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] border-y border-[#E2E8F0] py-3 print:py-2 text-center">
                  <div className="px-2 print:px-1">
                    <div className="text-xs print:text-[10px] text-[#64748B]">แผน</div>
                    <div className="mt-0.5 text-xl print:text-base font-bold text-[#0F172A] font-mono-num">
                      {typeItem.target.toLocaleString("th-TH")}
                    </div>
                  </div>
                  <div className="px-2 print:px-1">
                    <div className="text-xs print:text-[10px] text-[#64748B]">ตรวจแล้ว</div>
                    <div className="mt-0.5 text-xl print:text-base font-bold text-[#15803D] font-mono-num">
                      {typeItem.completed.toLocaleString("th-TH")}
                    </div>
                  </div>
                  <div className="px-2 print:px-1">
                    <div className="text-xs print:text-[10px] text-[#64748B]">คงเหลือ</div>
                    <div className="mt-0.5 text-xl print:text-base font-bold text-[#475569] font-mono-num">
                      {typeItem.remaining.toLocaleString("th-TH")}
                    </div>
                  </div>
                </div>

                <div className="text-xs print:text-[11px] text-[#64748B] space-y-2 print:space-y-1">
                  <div className="flex items-baseline justify-between gap-3 print:gap-1.5">
                    <span className="shrink-0">ทีมตรวจที่รับผิดชอบ:</span>
                    <span className="font-semibold text-[#0F172A] text-right">
                      {teamsUsed.length > 3
                        ? `ทีมที่ 1 – ${teamsUsed.length}`
                        : teamsUsed.join(", ") || "-"}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 print:gap-1.5">
                    <span className="shrink-0">ผลการตรวจ:</span>
                    <span className="font-semibold text-[#0F172A] font-mono-num text-right">
                      ปกติ {typeItem.normalCount} · พบข้อสังเกต {typeItem.findingCount}
                      {typeItem.inProgress > 0 ? ` · เลื่อน ${typeItem.inProgress}` : ""}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-6 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] rounded-b-lg flex items-center justify-end no-print">
                <button
                  type="button"
                  onClick={() => onNavigateType(typeItem.typeName)}
                  className={`text-xs font-semibold ${theme.accentText} hover:underline`}
                >
                  ดูรายการตรวจประเภทนี้ →
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Compact Executive Comparison Table + Findings Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 print:grid-cols-12 gap-6 print:gap-3">
        <div className="lg:col-span-7 print:col-span-7 bg-white border border-[#E2E8F0] rounded-lg shadow-xs overflow-hidden flex flex-col print-break-inside-avoid">
          <div className="px-6 py-5 print:px-4 print:py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base print:text-sm font-bold text-[#0F172A]">
                ตารางสรุปแผน ผล และร้อยละการดำเนินการ
              </h2>
              <p className="text-xs print:text-[11px] text-[#64748B] mt-0.5">
                เปรียบเทียบภาพรวมแยก 3 ประเภทการตรวจ
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("summary")}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline no-print whitespace-nowrap shrink-0"
            >
              ดูสรุปผู้บริหาร →
            </button>
          </div>

          <div className="overflow-x-auto print:overflow-visible flex-1">
            <table className="w-full min-w-[640px] print:min-w-0 table-fixed text-sm print:text-[11px] border-collapse">
              <colgroup>
                <col className="w-[35%]" />
                <col className="w-[9%]" />
                <col className="w-[11%]" />
                <col className="w-[11%]" />
                <col className="w-[12%]" />
                <col className="w-[9%]" />
                <col className="w-[13%]" />
              </colgroup>
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs print:text-[10px] font-semibold text-[#475569]">
                  <th className="py-3 px-5 print:py-2 print:px-2.5 text-left whitespace-nowrap">ประเภทการตรวจ</th>
                  <th className="py-3 px-2.5 print:py-2 print:px-1.5 text-right whitespace-nowrap">แผน</th>
                  <th className="py-3 px-2.5 print:py-2 print:px-1.5 text-right whitespace-nowrap">ตรวจแล้ว</th>
                  <th className="py-3 px-2.5 print:py-2 print:px-1.5 text-right whitespace-nowrap">คงเหลือ</th>
                  <th className="py-3 px-3 print:py-2 print:px-1.5 text-right whitespace-nowrap">ร้อยละ</th>
                  <th className="py-3 px-2.5 print:py-2 print:px-1.5 text-right whitespace-nowrap">ปกติ</th>
                  <th className="py-3 px-5 print:py-2 print:px-2.5 text-right whitespace-nowrap">พบข้อสังเกต</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {analytics.byType.map((item) => {
                  const theme = getTypeTheme(item.typeName);
                  return (
                    <tr
                      key={item.typeName}
                      onClick={() => onNavigateType(item.typeName)}
                      className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td
                        className="py-3.5 px-5 print:py-2 print:px-2.5 font-semibold text-[#0F172A]"
                        title={item.typeName}
                      >
                        <div className="flex items-center gap-2.5 print:gap-1.5 min-w-0">
                          <span className={`w-2.5 h-2.5 print:w-2 print:h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                          <span className="truncate print:whitespace-normal">{item.typeName}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num text-[#334155] whitespace-nowrap">
                        {item.target.toLocaleString("th-TH")}
                      </td>
                      <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num font-semibold text-[#15803D] whitespace-nowrap">
                        {item.completed.toLocaleString("th-TH")}
                      </td>
                      <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num text-[#64748B] whitespace-nowrap">
                        {item.remaining.toLocaleString("th-TH")}
                      </td>
                      <td className={`py-3.5 px-3 print:py-2 print:px-1.5 text-right font-mono-num font-bold whitespace-nowrap ${theme.accentText}`}>
                        {item.completionRate.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num text-[#334155] whitespace-nowrap">
                        {item.normalCount.toLocaleString("th-TH")}
                      </td>
                      <td className="py-3.5 px-5 print:py-2 print:px-2.5 text-right font-mono-num font-semibold text-[#B45309] whitespace-nowrap">
                        {item.findingCount.toLocaleString("th-TH")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#172554] text-white font-semibold">
                  <td className="py-3.5 px-5 print:py-2 print:px-2.5 whitespace-nowrap">รวมทั้งสิ้น</td>
                  <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num whitespace-nowrap">
                    {analytics.totals.target.toLocaleString("th-TH")}
                  </td>
                  <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num text-[#86EFAC] whitespace-nowrap">
                    {analytics.totals.completed.toLocaleString("th-TH")}
                  </td>
                  <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num whitespace-nowrap">
                    {analytics.totals.remaining.toLocaleString("th-TH")}
                  </td>
                  <td className="py-3.5 px-3 print:py-2 print:px-1.5 text-right font-mono-num text-[#FCD34D] whitespace-nowrap">
                    {analytics.totals.completionRate.toFixed(1)}%
                  </td>
                  <td className="py-3.5 px-2.5 print:py-2 print:px-1.5 text-right font-mono-num whitespace-nowrap">
                    {analytics.totals.normalCount.toLocaleString("th-TH")}
                  </td>
                  <td className="py-3.5 px-5 print:py-2 print:px-2.5 text-right font-mono-num text-[#FCD34D] whitespace-nowrap">
                    {analytics.totals.findingCount.toLocaleString("th-TH")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 print:col-span-5 bg-white border border-[#E2E8F0] rounded-lg shadow-xs p-6 print:p-4 flex flex-col justify-between print-break-inside-avoid">
          <div>
            <div className="mb-4 print:mb-2">
              <h2 className="text-base print:text-sm font-bold text-[#0F172A]">
                สัดส่วนผลการตรวจสอบภาพรวม
              </h2>
              <p className="text-xs print:text-[11px] text-[#64748B] mt-0.5">
                จำแนกตามสถานะข้อสังเกตและผลการตรวจ
              </p>
            </div>
            <FindingsBreakdownChart items={analytics.findingsBreakdown} />
          </div>
          <div className="pt-4 mt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
            <span>ข้อมูลถูกต้องตามทะเบียนควบคุม</span>
            <span className="font-semibold text-[#1E3A8A]">สสจ.แพร่</span>
          </div>
        </div>
      </section>

      {/* Monthly Schedule Strip Preview */}
      {analytics.monthlySchedule.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-lg shadow-xs p-6 print:p-4 print-break-inside-avoid">
          <div className="flex items-center justify-between gap-3 mb-4 print:mb-2">
            <div>
              <h2 className="text-base print:text-sm font-bold text-[#0F172A]">
                ปฏิทินแผนการตรวจและผลงานรายเดือน (ต.ค. 69 – ก.ย. 70)
              </h2>
              <p className="text-xs print:text-[11px] text-[#64748B] mt-0.5">
                คลิกที่แท่งเดือนเพื่อดูรายการสหกรณ์ที่กำหนดเข้าตรวจในเดือนนั้น
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("schedule")}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline no-print whitespace-nowrap shrink-0"
            >
              ดูปฏิทินรายเดือนเต็ม →
            </button>
          </div>
          <MonthlyScheduleStrip
            items={analytics.monthlySchedule}
            onSelectMonth={(_month) => onNavigateTab("schedule")}
          />
        </section>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 2: แยกประเภทการตรวจ (By Type)                                          */
/* -------------------------------------------------------------------------- */
interface ByTypeTabProps {
  analytics: InspectionAnalytics;
  selectedType: string;
  onSelectType: (typeName: string) => void;
  onSelectCooperative: (row: NormalizedInspectionRow) => void;
}

export const ByTypeTab: React.FC<ByTypeTabProps> = ({
  analytics,
  selectedType,
  onSelectType,
  onSelectCooperative,
}) => {
  const [selectedFinding, setSelectedFinding] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const groups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analytics.byType
      .filter((t) => selectedType === "all" || t.typeName === selectedType)
      .map((summary) => {
        const rows = sortByPlannedMonth(
          analytics.rows.filter((row) => {
            if (row.inspectionType !== summary.typeName) return false;
            if (selectedFinding !== "all" && row.findingCategory !== selectedFinding) return false;
            if (!q) return true;
            return (
              row.cooperativeName.toLowerCase().includes(q) ||
              row.inspector.toLowerCase().includes(q) ||
              (row.plannedMonth || "").toLowerCase().includes(q) ||
              row.statusRaw.toLowerCase().includes(q) ||
              row.findingRaw.toLowerCase().includes(q) ||
              row.notes.toLowerCase().includes(q)
            );
          })
        );
        return { summary, rows };
      });
  }, [analytics, selectedType, selectedFinding, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs for the 3 types + search */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectType("all")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
              selectedType === "all"
                ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                : "bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#94A3B8]"
            }`}
          >
            ทั้งหมด (3 ประเภท)
          </button>
          {analytics.byType.map((t) => {
            const theme = getTypeTheme(t.typeName);
            const isActive = selectedType === t.typeName;
            return (
              <button
                key={t.typeName}
                type="button"
                onClick={() => onSelectType(t.typeName)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  isActive
                    ? `${theme.barBg} text-white border-transparent`
                    : "bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]"
                }`}
              >
                <span>{t.typeName}</span>
                <span className={`font-mono-num ${isActive ? "text-white/90" : "text-[#64748B]"}`}>
                  ({t.target})
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสหกรณ์, ทีมตรวจ..."
              aria-label="ค้นหารายการตรวจ"
              className="pl-8 pr-3 py-2 text-xs border border-[#CBD5E1] rounded-md bg-white w-56 text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          <select
            value={selectedFinding}
            onChange={(e) => setSelectedFinding(e.target.value)}
            aria-label="กรองตามผลการตรวจ"
            className="px-3 py-2 text-xs font-medium border border-[#CBD5E1] rounded-md bg-white text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
          >
            <option value="all">ทุกผลการตรวจ</option>
            <option value="normal">ปกติ / ไม่พบข้อสังเกต</option>
            <option value="observation">พบข้อสังเกต</option>
            <option value="critical">พบข้อสังเกตสำคัญ</option>
            <option value="uninspected">รอดำเนินการตามแผน</option>
          </select>
        </div>
      </div>

      {/* Type Sections */}
      <div className="space-y-6 print:space-y-4">
        {groups.map(({ summary, rows }, groupIdx) => {
          const theme = getTypeTheme(summary.typeName);
          return (
            <div
              key={summary.typeName}
              className={`bg-white border border-[#E2E8F0] border-t-4 ${theme.topBorder} rounded-lg shadow-xs overflow-hidden`}
            >
              <div
                className={`px-6 py-4 print:px-4 print:py-2.5 ${theme.headerBg} border-b ${theme.border} flex flex-col md:flex-row print:flex-row md:items-center print:items-center justify-between gap-3`}
              >
                <div>
                  <h2 className={`text-base print:text-sm font-bold flex items-center gap-2 ${theme.accentText}`}>
                    {TYPE_ICONS[summary.typeName]}
                    <span>{summary.typeName}</span>
                  </h2>
                  <p className="text-xs print:text-[11px] text-[#64748B] mt-0.5">
                    แสดง {rows.length} รายการ จากเป้าหมาย {summary.target} แห่ง
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5 print:gap-3 text-xs print:text-[11px]">
                  <div>
                    <span className="text-[#64748B]">แผน: </span>
                    <span className="font-bold text-[#0F172A] font-mono-num">
                      {summary.target} แห่ง
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">ตรวจแล้ว: </span>
                    <span className="font-bold text-[#15803D] font-mono-num">
                      {summary.completed} แห่ง
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">คงเหลือ: </span>
                    <span className="font-bold text-[#0F172A] font-mono-num">
                      {summary.remaining} แห่ง
                    </span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">ร้อยละ: </span>
                    <span className={`text-sm print:text-xs font-bold font-mono-num ${theme.accentText}`}>
                      {summary.completionRate.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full min-w-[1060px] print:min-w-0 table-fixed text-sm print:text-[10.5px] border-collapse">
                  <colgroup>
                    <col className="w-[5%]" />
                    <col className="w-[20%]" />
                    <col className="w-[9%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                    <col className="w-[16%]" />
                    <col className="w-[22%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs print:text-[10px] font-semibold text-[#475569]">
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-center whitespace-nowrap">ลำดับ</th>
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-left whitespace-nowrap">ชื่อสหกรณ์</th>
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-left whitespace-nowrap">แผน (เดือน)</th>
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-left whitespace-nowrap">ผล (สถานะ)</th>
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-left whitespace-nowrap">การเข้าตรวจ</th>
                      <th className="py-3 px-3 print:py-2 print:px-1.5 text-left whitespace-nowrap">ทีมตรวจ</th>
                      <th className="py-3 px-4 print:py-2 print:px-2 text-left whitespace-nowrap">
                        รายละเอียดที่เกี่ยวข้อง / ข้อสังเกต
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-[#64748B]">
                          ไม่พบรายการที่ตรงกับเงื่อนไขการกรองในประเภทนี้
                        </td>
                      </tr>
                    ) : (
                      rows.map((row: NormalizedInspectionRow, index: number) => {
                        const inspectLabel =
                          row.inspectDate !== "-" ? row.inspectDate : "รอเข้าตรวจ";
                        const findingLabel =
                          row.findingRaw !== "-"
                            ? row.findingRaw
                            : FINDING_LABELS[row.findingCategory];
                        return (
                          <tr key={`${groupIdx}-${row.id}`} className="hover:bg-[#F8FAFC] transition-colors align-top">
                            <td className="py-3.5 px-3 print:py-2 print:px-1.5 text-center text-xs print:text-[10.5px] text-[#64748B] font-mono-num">
                              {index + 1}
                            </td>
                            <td
                              className="py-3.5 px-3 print:py-2 print:px-1.5 font-semibold text-[#0F172A] truncate"
                              title={`คลิกดูรายละเอียด: ${row.cooperativeName}`}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectCooperative(row)}
                                className="text-left truncate block w-full hover:text-[#1E3A8A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-xs cursor-pointer transition-colors"
                              >
                                {row.cooperativeName}
                              </button>
                            </td>
                            <td
                              className="py-3.5 px-3 print:py-2 print:px-1.5 text-xs print:text-[10.5px] text-[#334155] font-mono-num leading-snug break-words"
                              title={row.plannedMonth || "-"}
                            >
                              {row.plannedMonth || "-"}
                            </td>
                            <td className="py-3.5 px-3 print:py-2 print:px-1.5" title={row.statusRaw}>
                              <div className="flex items-center gap-1.5 text-xs print:text-[10.5px] font-semibold min-w-0">
                                {row.statusCategory === "completed" ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                                ) : row.statusCategory === "in_progress" ? (
                                  <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                                )}
                                <span
                                  className={`truncate print:whitespace-normal ${
                                    row.statusCategory === "completed"
                                      ? "text-[#15803D]"
                                      : row.statusCategory === "in_progress"
                                        ? "text-[#B45309]"
                                        : "text-[#64748B]"
                                  }`}
                                >
                                  {row.statusRaw}
                                </span>
                              </div>
                            </td>
                            <td
                              className="py-3.5 px-3 print:py-2 print:px-1.5 text-xs print:text-[10.5px] text-[#334155] font-mono-num"
                              title={inspectLabel}
                            >
                              <div className="truncate print:whitespace-normal">{inspectLabel}</div>
                            </td>
                            <td className="py-3.5 px-3 print:py-2 print:px-1.5 text-xs print:text-[10.5px]">
                              <div
                                className="font-semibold text-[#0F172A] truncate print:whitespace-normal"
                                title={row.inspector}
                              >
                                {row.inspector}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 print:py-2 print:px-2 text-xs print:text-[10.5px] leading-relaxed">
                              <div className="flex items-center gap-1.5 font-semibold min-w-0" title={findingLabel}>
                                {row.findingCategory === "normal" && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                                )}
                                {row.findingCategory === "observation" && (
                                  <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                )}
                                {row.findingCategory === "critical" && (
                                  <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                                )}
                                {row.findingCategory === "uninspected" && (
                                  <Clock className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                                )}
                                <span
                                  className={`truncate print:whitespace-normal ${
                                    row.findingCategory === "critical"
                                      ? "text-[#DC2626]"
                                      : row.findingCategory === "observation"
                                        ? "text-[#B45309]"
                                        : row.findingCategory === "normal"
                                          ? "text-[#15803D]"
                                          : "text-[#64748B]"
                                  }`}
                                >
                                  {findingLabel}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 3: ปฏิทินแผนรายเดือน (Monthly Schedule)                               */
/* -------------------------------------------------------------------------- */
interface ScheduleTabProps {
  analytics: InspectionAnalytics;
  onSelectCooperative: (row: NormalizedInspectionRow) => void;
  onSelectTeam: (teamName: string) => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  analytics,
  onSelectCooperative,
  onSelectTeam: _onSelectTeam,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({
    "ธ.ค.69": true,
  });

  const monthlySchedule = useMemo(() => {
    const counts = new Map<string, { planned: number; completed: number }>();
    for (const m of analytics.monthlySchedule) {
      counts.set(m.month, { planned: 0, completed: 0 });
    }
    for (const row of analytics.rows) {
      if (filterType !== "all" && row.inspectionType !== filterType) continue;
      const tokens = (row.plannedMonth || "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s && s !== "-");
      for (const m of tokens) {
        const prev = counts.get(m) ?? { planned: 0, completed: 0 };
        prev.planned += 1;
        if (row.statusCategory === "completed") prev.completed += 1;
        counts.set(m, prev);
      }
    }
    return Array.from(counts.entries()).map(([month, v]) => ({
      month,
      planned: v.planned,
      completed: v.completed,
    }));
  }, [analytics, filterType]);

  const monthBuckets = useMemo(() => {
    return monthlySchedule
      .map((m) => {
        const items = sortByInspectDate(
          analytics.rows.filter((r) => {
            if (filterType !== "all" && r.inspectionType !== filterType) return false;
            return (r.plannedMonth || "")
              .split(",")
              .map((s) => s.trim())
              .includes(m.month);
          })
        );
        return { month: m.month, items, planned: m.planned, completed: m.completed };
      })
      .filter((b) => selectedMonth === "all" || b.month === selectedMonth);
  }, [monthlySchedule, analytics.rows, filterType, selectedMonth]);

  const totalPlannedInFilter = monthlySchedule.reduce((sum, m) => sum + m.planned, 0);
  const totalCompletedInFilter = monthlySchedule.reduce((sum, m) => sum + m.completed, 0);
  const totalPendingInFilter = Math.max(0, totalPlannedInFilter - totalCompletedInFilter);
  const progressRate = totalPlannedInFilter > 0 ? (totalCompletedInFilter / totalPlannedInFilter) * 100 : 0;

  const toggleMonthExpand = (monthName: string) => {
    setExpandedMonths((prev) => ({
      ...prev,
      [monthName]: !prev[monthName],
    }));
  };

  return (
    <div className="space-y-7 print:space-y-4">
      {/* Type Filter & Quick Metrics Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B] mr-1">ประเภทการตรวจ :</span>
          <button
            type="button"
            onClick={() => setFilterType("all")}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
              filterType === "all"
                ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                : "bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]"
            }`}
          >
            ทุกประเภท
          </button>
          {analytics.byType.map((t) => {
            const theme = getTypeTheme(t.typeName);
            const isActive = filterType === t.typeName;
            return (
              <button
                key={t.typeName}
                type="button"
                onClick={() => setFilterType(t.typeName)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  isActive
                    ? `${theme.barBg} text-white border-transparent`
                    : "bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]"
                }`}
              >
                {t.typeName}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#334155]">
          <span>
            รวมตามแผน : <strong className="text-[#0F172A] font-mono-num font-bold text-sm">{totalPlannedInFilter} แห่ง</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            ตรวจแล้ว : <strong className="text-[#16A34A] font-mono-num font-bold text-sm">{totalCompletedInFilter} แห่ง</strong>
          </span>
          {selectedMonth !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedMonth("all")}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline ml-2"
            >
              แสดงทุกเดือน
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards Row matching mockup */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Title summary */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex items-start gap-3.5">
          <div className="p-3 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl text-[#1E3A8A] shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              สรุปผลการตรวจ
            </h2>
            <div className="text-sm font-bold text-[#0F172A]">
              ตามแผนรายเดือน
            </div>
            <div className="text-[11px] text-[#64748B]">(ต.ค. 69 – ก.ย. 70)</div>
          </div>
        </div>

        {/* Card 2: Target total */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">ตามแผนทั้งหมด</div>
            <div className="text-2xl font-bold text-[#0F172A] font-mono-num">
              {totalPlannedInFilter} <span className="text-sm font-normal text-[#64748B]">แห่ง</span>
            </div>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#64748B]">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Completed */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#16A34A] uppercase tracking-wider">ตรวจแล้ว</div>
            <div className="text-2xl font-bold text-[#16A34A] font-mono-num">
              {totalCompletedInFilter} <span className="text-sm font-normal text-[#64748B]">แห่ง</span>
            </div>
          </div>
          <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl text-[#16A34A]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Pending */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#D97706] uppercase tracking-wider">รอดำเนินการ</div>
            <div className="text-2xl font-bold text-[#D97706] font-mono-num">
              {totalPendingInFilter} <span className="text-sm font-normal text-[#64748B]">แห่ง</span>
            </div>
          </div>
          <div className="p-3 bg-[#FEF3C7] border border-[#FDE68A] rounded-xl text-[#D97706]">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 5: Progress Rate */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider">ความคืบหน้า</span>
            <span className="text-xl font-bold text-[#1E3A8A] font-mono-num">{progressRate.toFixed(1)}%</span>
          </div>
          <div className="w-full h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#16A34A] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progressRate))}%` }}
            />
          </div>
        </div>
      </section>

      {/* Monthly Interactive Strip */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-xs">
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-5 bg-[#1E3A8A] rounded-xs" />
            <h2 className="text-base font-bold text-[#0F172A]">
              ภาพรวมตามเดือน
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            แสดงจำนวนแผน/ผลการตรวจในแต่ละเดือนของปีงบประมาณ 2570 (คลิกเลือกเดือนเพื่อกรอง)
          </p>
        </div>
        <MonthlyScheduleStrip
          items={monthlySchedule}
          selectedMonth={selectedMonth}
          onSelectMonth={(m) => setSelectedMonth(selectedMonth === m ? "all" : m)}
          barColorClass="bg-[#1E3A8A]"
        />
      </section>

      {/* Detailed Monthly Schedule Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 px-1">
          <div className="w-2 h-5 bg-[#1E3A8A] rounded-xs" />
          <h2 className="text-lg font-bold text-[#0F172A]">
            รายละเอียดการตรวจรายเดือน
          </h2>
        </div>

        <div className="space-y-4">
          {monthBuckets.map(({ month, items, planned, completed }) => {
            const isExpanded = expandedMonths[month] ?? (selectedMonth === month || month === "ธ.ค.69");
            const monthRate = planned > 0 ? (completed / planned) * 100 : 0;

            return (
              <div
                key={month}
                className="bg-white border border-[#E2E8F0] rounded-xl shadow-xs overflow-hidden transition-all"
              >
                {/* Accordion Header */}
                <button
                  type="button"
                  onClick={() => toggleMonthExpand(month)}
                  className="w-full px-6 py-4 bg-[#F8FAFC] hover:bg-[#F1F5F9] border-b border-[#E2E8F0] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="p-1 text-[#64748B]">
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
                        <span className="text-base font-bold text-[#0F172A]">
                          {month}
                        </span>
                        <span className="text-xs text-[#64748B]">
                          ประจำเดือน : {month}
                        </span>
                        <span className="hidden sm:inline text-xs text-[#64748B]">|</span>
                        <span className="hidden sm:inline text-xs font-semibold text-[#1E3A8A]">
                          ตามแผน {planned} แห่ง
                        </span>
                        {completed > 0 && (
                          <>
                            <span className="hidden sm:inline text-xs text-[#64748B]">|</span>
                            <span className="hidden sm:inline text-xs font-bold text-[#16A34A]">
                              ตรวจแล้ว {completed} แห่ง
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden md:flex items-center gap-3">
                      <div className="w-32 h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#16A34A]"
                          style={{ width: `${Math.min(100, monthRate)}%` }}
                        />
                      </div>
                    </div>
                    <span className="px-3.5 py-1.5 bg-white border border-[#CBD5E1] rounded-lg text-xs font-bold text-[#0F172A] shadow-2xs whitespace-nowrap">
                      {completed} / {planned} ตรวจแล้ว ({monthRate.toFixed(1)}%)
                    </span>
                  </div>
                </button>

                {/* Accordion Body / Table */}
                {isExpanded && (
                  <div>
                    {items.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#64748B]">
                        ไม่มีสหกรณ์ที่มีกำหนดตรวจในเดือนนี้ตามเงื่อนไขที่เลือก
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[1140px] table-fixed text-sm border-collapse">
                          <colgroup>
                            <col className="w-[5%]" />
                            <col className="w-[18%]" />
                            <col className="w-[21%]" />
                            <col className="w-[16%]" />
                            <col className="w-[11%]" />
                            <col className="w-[8%]" />
                            <col className="w-[10%]" />
                            <col className="w-[11%]" />
                          </colgroup>
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-[#475569]">
                              <th className="py-3 pl-4 pr-2 text-center whitespace-nowrap">ลำดับ</th>
                              <th className="py-3 px-3 text-left whitespace-nowrap">ประเภทการตรวจ</th>
                              <th className="py-3 px-3 text-left whitespace-nowrap">สหกรณ์ที่เข้าตรวจ</th>
                              <th className="py-3 px-3 text-left whitespace-nowrap">สถานะ</th>
                              <th className="py-3 px-3 text-left whitespace-nowrap">วันที่เข้าตรวจ</th>
                              <th className="py-3 px-3 text-center whitespace-nowrap">ทีมตรวจ</th>
                              <th className="py-3 px-3 text-center whitespace-nowrap">ดำเนินการ</th>
                              <th className="py-3 pl-2 pr-4 text-center whitespace-nowrap">รายละเอียด</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {items.map((item, itemIdx) => {
                              const theme = getTypeTheme(item.inspectionType);
                              const isCompleted = item.statusCategory === "completed";
                              const isInProgress = item.statusCategory === "in_progress";
                              const hasInspectDate = Boolean(item.inspectDate && item.inspectDate !== "-");
                              const inspectLabel = hasInspectDate ? item.inspectDate : "รอเข้าตรวจ";

                              return (
                                <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors align-middle">
                                  <td className="py-3.5 pl-4 pr-2 text-center text-xs text-[#64748B] font-mono-num">
                                    {itemIdx + 1}
                                  </td>
                                  <td className="py-3.5 px-3">
                                    <div className={`inline-flex items-center gap-1.5 text-xs font-semibold min-w-0 max-w-full ${theme.accentText}`}>
                                      <span className={`w-2 h-2 rounded-xs shrink-0 ${theme.dotBg}`} />
                                      <span className="truncate" title={item.inspectionType}>{item.inspectionType}</span>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-3">
                                    <button
                                      type="button"
                                      onClick={() => onSelectCooperative(item)}
                                      className="text-left font-bold text-[#0F172A] hover:text-[#1E3A8A] hover:underline cursor-pointer transition-colors leading-snug block w-full"
                                      title={item.cooperativeName}
                                    >
                                      {item.cooperativeName}
                                    </button>
                                  </td>
                                  <td className="py-3.5 px-3">
                                    <div className="flex items-start gap-1.5 text-xs font-semibold leading-snug">
                                      {isCompleted ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                                      ) : isInProgress ? (
                                        <Clock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                                      ) : (
                                        <Clock className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" />
                                      )}
                                      <span className={`min-w-0 break-words ${isCompleted ? "text-[#15803D]" : isInProgress ? "text-[#B45309]" : "text-[#64748B]"}`}>
                                        {item.statusRaw}
                                      </span>
                                    </div>
                                  </td>
                                  <td
                                    className={`py-3.5 px-3 text-xs font-mono-num leading-snug ${
                                      hasInspectDate ? "font-medium text-[#334155]" : "text-[#94A3B8]"
                                    }`}
                                    title={inspectLabel}
                                  >
                                    {inspectLabel}
                                  </td>
                                  <td className="py-3.5 px-3 text-center text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                                    {item.inspector}
                                  </td>
                                  <td className="py-3.5 px-3 text-center text-xs">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold whitespace-nowrap ${
                                      isCompleted
                                        ? "bg-[#DCFCE7] text-[#166534]"
                                        : isInProgress
                                          ? "bg-[#FEF3C7] text-[#92400E]"
                                          : "bg-[#F1F5F9] text-[#475569]"
                                    }`}>
                                      {isCompleted ? "ตรวจแล้ว" : "รอดำเนินการ"}
                                    </span>
                                  </td>
                                  <td className="py-3.5 pl-2 pr-4 text-center">
                                    <button
                                      type="button"
                                      onClick={() => onSelectCooperative(item)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-lg shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <Eye className="w-3.5 h-3.5 shrink-0" />
                                      <span>ดูรายละเอียด</span>
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 4: ทีมตรวจ (Inspection Teams)                                          */
/* -------------------------------------------------------------------------- */
interface TeamsTabProps {
  analytics: InspectionAnalytics;
  onSelectCooperative: (row: NormalizedInspectionRow) => void;
  onSelectTeam: (teamName: string) => void;
}

function getTeamSortOrder(teamName: string): number {
  if (teamName.includes("กตส")) return 999;
  const match = teamName.match(/(\d+)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  return 500;
}

interface TeamColorTheme {
  rowBg: string;
  hoverBg: string;
  accentBorder: string;
  titleText: string;
  cardHeaderBg: string;
  cardBodyBg: string;
  cardBorder: string;
  dotBg: string;
}

const TEAM_COLOR_PALETTE: Record<number, TeamColorTheme> = {
  1: {
    rowBg: "bg-[#F0F9FF]",
    hoverBg: "hover:bg-[#E0F2FE]/80",
    accentBorder: "border-l-[#0284C7]",
    titleText: "text-[#0369A1]",
    cardHeaderBg: "bg-[#E0F2FE]",
    cardBodyBg: "bg-[#F0F9FF]",
    cardBorder: "border-[#BAE6FD]",
    dotBg: "bg-[#0284C7]",
  },
  2: {
    rowBg: "bg-[#FFF7ED]",
    hoverBg: "hover:bg-[#FFEDD5]/80",
    accentBorder: "border-l-[#EA580C]",
    titleText: "text-[#9A3412]",
    cardHeaderBg: "bg-[#FFEDD5]",
    cardBodyBg: "bg-[#FFF7ED]",
    cardBorder: "border-[#FED7AA]",
    dotBg: "bg-[#EA580C]",
  },
  3: {
    rowBg: "bg-[#F0FDF4]",
    hoverBg: "hover:bg-[#DCFCE7]/80",
    accentBorder: "border-l-[#16A34A]",
    titleText: "text-[#166534]",
    cardHeaderBg: "bg-[#DCFCE7]",
    cardBodyBg: "bg-[#F0FDF4]",
    cardBorder: "border-[#BBF7D0]",
    dotBg: "bg-[#16A34A]",
  },
  4: {
    rowBg: "bg-[#FFF1F2]",
    hoverBg: "hover:bg-[#FFE4E6]/80",
    accentBorder: "border-l-[#E11D48]",
    titleText: "text-[#9F1239]",
    cardHeaderBg: "bg-[#FFE4E6]",
    cardBodyBg: "bg-[#FFF1F2]",
    cardBorder: "border-[#FECDD3]",
    dotBg: "bg-[#E11D48]",
  },
  5: {
    rowBg: "bg-[#EEF2FF]",
    hoverBg: "hover:bg-[#E0E7FF]/80",
    accentBorder: "border-l-[#4F46E5]",
    titleText: "text-[#3730A3]",
    cardHeaderBg: "bg-[#E0E7FF]",
    cardBodyBg: "bg-[#EEF2FF]",
    cardBorder: "border-[#C7D2FE]",
    dotBg: "bg-[#4F46E5]",
  },
  6: {
    rowBg: "bg-[#FEFCE8]",
    hoverBg: "hover:bg-[#FEF08A]/70",
    accentBorder: "border-l-[#CA8A04]",
    titleText: "text-[#854D0E]",
    cardHeaderBg: "bg-[#FEF08A]/60",
    cardBodyBg: "bg-[#FEFCE8]",
    cardBorder: "border-[#FEF08A]",
    dotBg: "bg-[#CA8A04]",
  },
  7: {
    rowBg: "bg-[#F0FDFA]",
    hoverBg: "hover:bg-[#CCFBF1]/80",
    accentBorder: "border-l-[#0D9488]",
    titleText: "text-[#115E59]",
    cardHeaderBg: "bg-[#CCFBF1]",
    cardBodyBg: "bg-[#F0FDFA]",
    cardBorder: "border-[#99F6E4]",
    dotBg: "bg-[#0D9488]",
  },
  999: {
    rowBg: "bg-[#F8FAFC]",
    hoverBg: "hover:bg-[#F1F5F9]/80",
    accentBorder: "border-l-[#475569]",
    titleText: "text-[#1E293B]",
    cardHeaderBg: "bg-[#F1F5F9]",
    cardBodyBg: "bg-[#F8FAFC]",
    cardBorder: "border-[#CBD5E1]",
    dotBg: "bg-[#475569]",
  },
};

function getTeamColorTheme(teamName: string, fallbackIndex = 0): TeamColorTheme {
  const order = getTeamSortOrder(teamName);
  if (TEAM_COLOR_PALETTE[order]) {
    return TEAM_COLOR_PALETTE[order];
  }
  const paletteKeys = [1, 2, 3, 4, 5, 6, 7];
  return TEAM_COLOR_PALETTE[paletteKeys[fallbackIndex % paletteKeys.length]];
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

function sortByPlannedMonth(rows: NormalizedInspectionRow[]): NormalizedInspectionRow[] {
  return [...rows].sort((a, b) => {
    const ka = getPlannedMonthSortKey(a.plannedMonth);
    const kb = getPlannedMonthSortKey(b.plannedMonth);
    if (ka !== kb) return ka - kb;
    const statusDiff = STATUS_SORT_ORDER[a.statusCategory] - STATUS_SORT_ORDER[b.statusCategory];
    if (statusDiff !== 0) return statusDiff;
    return a.cooperativeName.localeCompare(b.cooperativeName, "th");
  });
}

function normalizeYearToBE(rawYear: number): number {
  if (rawYear < 100) return 2500 + rawYear;
  if (rawYear >= 1900 && rawYear <= 2199) return rawYear + 543;
  return rawYear;
}

function getInspectDateSortKey(inspectDate?: string): number {
  const raw = (inspectDate || "")
    .trim()
    .replace(/[๐-๙]/g, (ch) => String(ch.charCodeAt(0) - 0x0e50));
  if (!raw || raw === "-" || raw.includes("รอเข้าตรวจ")) return 99999999;

  // 1) ISO format: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = raw.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const year = normalizeYearToBE(parseInt(isoMatch[1], 10));
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    return year * 10000 + month * 100 + day;
  }

  // 2) Thai text format: "2 ธันวาคม 2569", "15-16 ธ.ค. 69", etc.
  for (const [pattern, monthNum] of THAI_MONTH_MAP) {
    const monthMatch = raw.match(pattern);
    if (monthMatch && monthMatch.index !== undefined) {
      const before = raw.slice(0, monthMatch.index);
      const after = raw.slice(monthMatch.index + monthMatch[0].length);
      const dayMatches = before.match(/\d{1,2}/g);
      const day = dayMatches ? parseInt(dayMatches[0], 10) : 1;
      const yearMatch = after.match(/(25\d{2}|20\d{2}|\d{2})/);
      const year = yearMatch
        ? normalizeYearToBE(parseInt(yearMatch[1], 10))
        : monthNum >= 10
          ? 2569
          : 2570;
      return year * 10000 + monthNum * 100 + day;
    }
  }

  // 3) Slash format: DD/MM/YYYY or DD/MM/YY
  const dmyMatch = raw.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    const year = normalizeYearToBE(parseInt(dmyMatch[3], 10));
    return year * 10000 + month * 100 + day;
  }

  return 99999999;
}

function sortByInspectDate(rows: NormalizedInspectionRow[]): NormalizedInspectionRow[] {
  return [...rows].sort((a, b) => {
    const ka = getInspectDateSortKey(a.inspectDate);
    const kb = getInspectDateSortKey(b.inspectDate);
    if (ka !== kb) return ka - kb;
    const statusDiff = STATUS_SORT_ORDER[a.statusCategory] - STATUS_SORT_ORDER[b.statusCategory];
    if (statusDiff !== 0) return statusDiff;
    return a.cooperativeName.localeCompare(b.cooperativeName, "th");
  });
}

export const TeamsTab: React.FC<TeamsTabProps> = ({
  analytics,
  onSelectCooperative,
  onSelectTeam,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("all");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");
  const [activeSelectedTeam, setActiveSelectedTeam] = useState<string>("ทีมที่ 3");

  const teamAssignments = useMemo(() => {
    const map = new Map<string, NormalizedInspectionRow[]>();
    for (const row of analytics.rows) {
      const key = row.inspector || "-";
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .map(([teamName, rows]) => ({
        teamName,
        rows: sortByPlannedMonth(rows),
        completed: rows.filter((r) => r.statusCategory === "completed").length,
        target: rows.length,
      }))
      .sort((a, b) => getTeamSortOrder(a.teamName) - getTeamSortOrder(b.teamName));
  }, [analytics.rows]);

  const filteredTeamAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teamAssignments
      .filter((group) => {
        if (selectedTeamFilter !== "all" && group.teamName !== selectedTeamFilter) {
          return false;
        }
        return true;
      })
      .map((group) => {
        const matchTeamName = q ? group.teamName.toLowerCase().includes(q) : true;
        const filteredRows = group.rows.filter((r) => {
          if (selectedStatusFilter === "completed" && r.statusCategory !== "completed") return false;
          if (selectedStatusFilter === "pending" && r.statusCategory === "completed") return false;
          if (q) {
            const matchCoop = r.cooperativeName.toLowerCase().includes(q);
            if (!matchTeamName && !matchCoop) return false;
          }
          return true;
        });
        return { ...group, filteredRows };
      })
      .filter((group) => {
        if (selectedStatusFilter !== "all" || q) {
          return group.filteredRows.length > 0;
        }
        return true;
      });
  }, [teamAssignments, searchQuery, selectedTeamFilter, selectedStatusFilter]);

  const activeGroup = useMemo(() => {
    if (filteredTeamAssignments.length === 0) return null;
    if (selectedTeamFilter !== "all") {
      return (
        filteredTeamAssignments.find((g) => g.teamName === selectedTeamFilter) ??
        filteredTeamAssignments[0]
      );
    }
    return (
      filteredTeamAssignments.find((g) => g.teamName === activeSelectedTeam) ??
      filteredTeamAssignments[0]
    );
  }, [filteredTeamAssignments, selectedTeamFilter, activeSelectedTeam]);

  const validTeams = teamAssignments.filter((g) => g.teamName !== "-");
  const hasKtsTeam = validTeams.some((g) => g.teamName.includes("กตส"));
  const regularTeamsCount = validTeams.filter((g) => !g.teamName.includes("กตส")).length;
  const totalTeamsCount = validTeams.length;
  const totalTargetCount = analytics.totals.target;
  const totalCompletedCount = analytics.totals.completed;
  const overallRate = totalTargetCount > 0 ? (totalCompletedCount / totalTargetCount) * 100 : 0;

  const uniqueCoopStats = useMemo(() => {
    const groups: Array<{ rep: string; types: Set<string>; hasCompleted: boolean }> = [];
    for (const row of analytics.rows) {
      const rawName = (row.cooperativeName || "").trim();
      if (!rawName || rawName === "-") continue;
      let entry = groups.find((g) => matchCoopName(g.rep, rawName));
      if (!entry) {
        entry = { rep: rawName, types: new Set<string>(), hasCompleted: false };
        groups.push(entry);
      }
      entry.types.add(row.inspectionType);
      if (row.statusCategory === "completed") {
        entry.hasCompleted = true;
      }
    }
    const uniqueCoopCount = groups.length;
    const uniqueCompletedCoopCount = groups.filter((g) => g.hasCompleted).length;
    const multiTypeCoopCount = groups.filter((g) => g.types.size > 1).length;
    return {
      uniqueCoopCount,
      uniqueCompletedCoopCount,
      multiTypeCoopCount,
      hasDuplicates: totalTargetCount > uniqueCoopCount,
    };
  }, [analytics.rows, totalTargetCount]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedTeamFilter("all");
    setSelectedStatusFilter("all");
  };

  const formattedDate = new Intl.DateTimeFormat("th-TH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* 4 Top KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 items-stretch">
        {/* Card 1: ทีมตรวจทั้งหมด */}
        <div className="bg-gradient-to-br from-[#E0F2FE] via-[#EFF6FF] to-[#DBEAFE] border border-[#BFDBFE] rounded-2xl p-5 shadow-xs flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-bold text-[#1E40AF] uppercase tracking-wide">
              ทีมตรวจทั้งหมด
            </div>
            <div className="text-3xl font-extrabold text-[#1E3A8A] font-mono-num">
              {totalTeamsCount} <span className="text-lg font-bold">ทีม</span>
            </div>
            {hasKtsTeam && (
              <div className="text-[11px] font-medium text-[#1E40AF]/80">
                ทีมที่ 1–{regularTeamsCount} และ กตส.
              </div>
            )}
          </div>
          <div className="p-3 bg-white/80 rounded-2xl border border-[#BFDBFE] shadow-2xs text-[#1D4ED8] shrink-0">
            <Users className="w-7 h-7" />
          </div>
        </div>

        {/* Card 2: รายการตรวจทั้งหมด / สหกรณ์ไม่ซ้ำ */}
        <div className="bg-gradient-to-br from-[#E0F2FE] via-[#EFF6FF] to-[#DBEAFE] border border-[#BFDBFE] rounded-2xl p-5 shadow-xs flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-bold text-[#1E40AF] uppercase tracking-wide">
              {uniqueCoopStats.hasDuplicates ? "รายการตรวจทั้งหมด" : "สหกรณ์ที่รับผิดชอบทั้งหมด"}
            </div>
            <div className="text-3xl font-extrabold text-[#1E3A8A] font-mono-num">
              {totalTargetCount}{" "}
              <span className="text-lg font-bold">
                {uniqueCoopStats.hasDuplicates ? "รายการ" : "แห่ง"}
              </span>
            </div>
            {uniqueCoopStats.hasDuplicates && (
              <div className="text-[11px] font-medium text-[#1E40AF]/80">
                ครอบคลุม {uniqueCoopStats.uniqueCoopCount} สหกรณ์ (ไม่ซ้ำ)
              </div>
            )}
          </div>
          <div className="p-3 bg-white/80 rounded-2xl border border-[#BFDBFE] shadow-2xs text-[#1D4ED8] shrink-0">
            <Building2 className="w-7 h-7" />
          </div>
        </div>

        {/* Card 3: ตรวจแล้ว */}
        <div className="bg-gradient-to-br from-[#DCFCE7] via-[#F0FDF4] to-[#BBF7D0] border border-[#86EFAC] rounded-2xl p-5 shadow-xs flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-bold text-[#166534] uppercase tracking-wide">
              ตรวจแล้ว
            </div>
            <div className="text-3xl font-extrabold text-[#15803D] font-mono-num">
              {totalCompletedCount}{" "}
              <span className="text-lg font-bold">
                {uniqueCoopStats.hasDuplicates ? "รายการ" : "แห่ง"}
              </span>
            </div>
            {uniqueCoopStats.hasDuplicates && (
              <div className="text-[11px] font-medium text-[#166534]/80">
                จาก {uniqueCoopStats.uniqueCompletedCoopCount} สหกรณ์ (ไม่ซ้ำ)
              </div>
            )}
          </div>
          <div className="p-3 bg-white/80 rounded-2xl border border-[#BBF7D0] shadow-2xs text-[#16A34A] shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
        </div>

        {/* Card 4: ความคืบหน้าโดยรวม */}
        <div className="bg-gradient-to-br from-[#FEF3C7] via-[#FFFBEB] to-[#FDE68A] border border-[#FCD34D] rounded-2xl p-5 shadow-xs flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-bold text-[#92400E] uppercase tracking-wide">
              ความคืบหน้าโดยรวม
            </div>
            <div className="text-3xl font-extrabold text-[#B45309] font-mono-num">
              {overallRate.toFixed(1)}%
            </div>
            <div className="text-[11px] font-medium text-[#92400E]/80">
              จาก {totalCompletedCount} / {totalTargetCount} รายการ
            </div>
          </div>
          <div className="p-3 bg-white/80 rounded-2xl border border-[#FDE68A] shadow-2xs text-[#D97706] shrink-0">
            <TrendingUp className="w-7 h-7" />
          </div>
        </div>
      </section>

      {/* Filter & Toolbar Header */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl text-[#1E3A8A]">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                รายละเอียดรายทีมตรวจ
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                เลือกทีมตรวจเพื่อตรวจสอบรายชื่อสหกรณ์ในความรับผิดชอบและผลการตรวจ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อสหกรณ์..."
                aria-label="ค้นหาชื่อสหกรณ์"
                className="pl-10 pr-3.5 py-2 text-xs border border-[#CBD5E1] rounded-xl bg-white w-52 sm:w-60 text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            {/* Team Filter */}
            <select
              value={selectedTeamFilter}
              onChange={(e) => {
                const value = e.target.value;
                setSelectedTeamFilter(value);
                if (value !== "all") {
                  setActiveSelectedTeam(value);
                }
              }}
              aria-label="กรองตามทีมตรวจ"
              className="px-3.5 py-2 text-xs font-semibold border border-[#CBD5E1] rounded-xl bg-white text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
            >
              <option value="all">ทั้งหมดทุกทีม</option>
              {teamAssignments.map((g) => (
                <option key={g.teamName} value={g.teamName}>
                  {g.teamName}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              aria-label="กรองตามสถานะ"
              className="px-3.5 py-2 text-xs font-semibold border border-[#CBD5E1] rounded-xl bg-white text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="completed">ตรวจแล้ว</option>
              <option value="pending">ยังไม่ได้ตรวจ</option>
            </select>

            {/* Reset Button */}
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ล้างตัวกรอง</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Layout: Split Table (Left) + Selected Team Card (Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Table View */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#172554] text-white text-xs font-bold uppercase tracking-wider">
                  <th className="py-4 px-4 text-left whitespace-nowrap">ทีม / ชุดตรวจ</th>
                  <th className="py-4 px-3 text-center whitespace-nowrap">สหกรณ์ที่รับผิดชอบ</th>
                  <th className="py-4 px-3 text-center whitespace-nowrap">ตรวจแล้ว</th>
                  <th className="py-4 px-3 text-center whitespace-nowrap">ร้อยละความก้าวหน้า</th>
                  <th className="py-4 px-4 text-left whitespace-nowrap">ความคืบหน้า</th>
                  <th className="py-4 px-4 text-center whitespace-nowrap">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredTeamAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-4 text-center">
                      <div className="text-sm font-semibold text-[#334155]">
                        ไม่พบทีมตรวจหรือสหกรณ์ที่ตรงกับเงื่อนไขตัวกรอง
                      </div>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-lg transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>ล้างตัวกรอง</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredTeamAssignments.map((group, idx) => {
                    const pct =
                      group.target > 0
                        ? Math.round((group.completed / group.target) * 1000) / 10
                        : 0;
                    const theme = getTeamColorTheme(group.teamName, idx);
                    const isSelected = activeGroup?.teamName === group.teamName;

                    return (
                      <tr
                        key={group.teamName}
                        onClick={() => {
                          setActiveSelectedTeam(group.teamName);
                          if (
                            group.rows.some(
                              (r) => r.inspectionType === "ตรวจสอบโดยทีมระดับจังหวัด"
                            )
                          ) {
                            onSelectTeam(group.teamName);
                          }
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#EFF6FF]/70 ring-2 ring-inset ring-[#2563EB]"
                            : `${theme.rowBg} ${theme.hoverBg}`
                        }`}
                      >
                        <td className="py-3.5 px-4 font-bold text-[#0F172A] whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-3 h-3 rounded-full ${theme.dotBg} shrink-0`} />
                            <span>{group.teamName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono-num font-semibold text-[#0F172A]">
                          {group.target}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono-num font-semibold text-[#15803D]">
                          {group.completed}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono-num font-bold text-[#1E3A8A]">
                          {pct.toFixed(1)}%
                        </td>
                        <td className="py-3.5 px-4 w-36">
                          <div className="w-full h-3 bg-[#E2E8F0] rounded-full overflow-hidden p-0.5">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                pct > 0 ? "bg-[#16A34A]" : "bg-[#CBD5E1]"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSelectedTeam(group.teamName);
                              onSelectTeam(group.teamName);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg shadow-2xs transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>ดูรายละเอียด</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Details Card (Active Selected Team Breakdown) */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
          {activeGroup ? (() => {
            const activePct =
              activeGroup.target > 0
                ? Math.round((activeGroup.completed / activeGroup.target) * 1000) / 10
                : 0;
            const theme = getTeamColorTheme(activeGroup.teamName);

            return (
              <div className="divide-y divide-[#E2E8F0]">
                {/* Header Banner */}
                <div className={`p-6 bg-gradient-to-r from-[#172554] to-[#1E3A8A] text-white flex items-center justify-between gap-4`}>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-white/10 rounded-xl">
                        <Users className="w-5 h-5 text-[#FCD34D]" />
                      </div>
                      <h3 className="text-lg font-bold text-white tracking-wide">
                        {activeGroup.teamName}
                      </h3>
                    </div>
                    <p className="text-xs text-[#CBD5E1] pl-1">
                      สหกรณ์ที่รับผิดชอบ {activeGroup.target} แห่ง · ความคืบหน้า {activePct.toFixed(1)}%
                    </p>
                  </div>

                  <span className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 shadow-xs whitespace-nowrap ${
                    activeGroup.completed > 0
                      ? "bg-[#DCFCE7] text-[#166534]"
                      : "bg-[#FEF3C7] text-[#92400E]"
                  }`}>
                    ตรวจแล้ว {activeGroup.completed}/{activeGroup.target}
                  </span>
                </div>

                {/* Cooperative List */}
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                      <span>
                        {activeGroup.filteredRows.length !== activeGroup.rows.length
                          ? `รายชื่อสหกรณ์ที่ตรงเงื่อนไข (${activeGroup.filteredRows.length} จาก ${activeGroup.rows.length} แห่ง)`
                          : `รายชื่อสหกรณ์ที่รับผิดชอบ (${activeGroup.rows.length} แห่ง)`}
                      </span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => onSelectTeam(activeGroup.teamName)}
                      className="text-xs font-bold text-[#1E3A8A] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      เปิดป๊อปอัปทีมทั้งหมด →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {activeGroup.filteredRows.map((r) => {
                      const isCompleted = r.statusCategory === "completed";
                      return (
                        <div
                          key={r.id}
                          onClick={() => onSelectCooperative(r)}
                          className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isCompleted
                              ? "bg-[#F0FDF4] border-[#BBF7D0] hover:bg-[#DCFCE7]/60"
                              : "bg-[#F8FAFC] border-[#E2E8F0] hover:bg-[#F1F5F9]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                              isCompleted
                                ? "bg-[#16A34A] text-white border-[#16A34A]"
                                : "bg-white text-[#94A3B8] border-[#CBD5E1]"
                            }`}>
                              {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-slate-300" />}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-[#0F172A] truncate">
                                {r.cooperativeName}
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-[#64748B] mt-0.5">
                                <span>แผนเดือน: {r.plannedMonth || "-"}</span>
                                <span>·</span>
                                <span className={isCompleted ? "text-[#15803D] font-semibold" : "text-[#D97706]"}>
                                  {r.statusRaw}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 ${
                            isCompleted
                              ? "bg-[#DCFCE7] text-[#166534]"
                              : "bg-[#FEF3C7] text-[#92400E]"
                          }`}>
                            {isCompleted ? "ตรวจแล้ว" : "ยังไม่ได้ตรวจ"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
                  <span>คลิกที่สหกรณ์เพื่อดูข้อสังเกตและเอกสาร PDF</span>
                  <button
                    type="button"
                    onClick={() => onSelectTeam(activeGroup.teamName)}
                    className="font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    ดูข้อมูลทีมทั้งหมด
                  </button>
                </div>
              </div>
            );
          })() : (
            <div className="p-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-[#334155]">
                ไม่พบรายละเอียดที่ตรงกับตัวกรอง
              </div>
              <p className="text-xs text-[#64748B]">
                ลองเปลี่ยนทีมตรวจ สถานะ หรือคำค้นหาใหม่อีกครั้ง
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ล้างตัวกรอง</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Roster of Teams 1–7 */}
      {analytics.teamRoster.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs">
          <div className="mb-5">
            <h2 className="text-base font-bold text-[#0F172A]">
              รายชื่อคณะผู้ตรวจการสหกรณ์ระดับจังหวัด (ทีมที่ 1 – 7)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              รายชื่อประธานคณะ ผู้ตรวจการสหกรณ์ เลขานุการ และผู้ช่วยผู้ตรวจการ
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {analytics.teamRoster.map((team, idx) => {
              const theme = getTeamColorTheme(team.teamName, idx);
              return (
                <div
                  key={team.teamName}
                  className={`border ${theme.cardBorder} border-l-4 ${theme.accentBorder} rounded-xl overflow-hidden ${theme.cardBodyBg} shadow-2xs`}
                >
                  <div className={`px-5 py-3.5 ${theme.cardHeaderBg} border-b ${theme.cardBorder} flex items-center justify-between gap-2 text-sm font-bold ${theme.titleText}`}>
                    <button
                      type="button"
                      onClick={() => onSelectTeam(team.teamName)}
                      className="text-left hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm"
                    >
                      {team.teamName}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTeam(team.teamName)}
                      className="no-print inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white/90 hover:bg-white border border-current/25 rounded-lg shadow-2xs cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>ดูรายละเอียด</span>
                    </button>
                  </div>
                  <ul className="p-5 space-y-2.5 text-sm">
                    {team.members.map((m, mIdx) => (
                      <li
                        key={`${team.teamName}-${mIdx}`}
                        className="flex items-baseline justify-between gap-3 pb-2 border-b border-black/5 last:border-b-0 last:pb-0"
                      >
                        <span
                          className="text-[#0F172A] font-medium truncate min-w-0"
                          title={m.name}
                        >
                          {m.name}
                        </span>
                        <span className="text-xs text-[#475569] shrink-0 whitespace-nowrap">
                          {m.role}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 5: สรุปผลและข้อสังเกต (Executive Summary & Findings)                    */
/* -------------------------------------------------------------------------- */
interface SummaryTabProps {
  analytics: InspectionAnalytics;
  brief: ExecutiveBrief | null;
  isGeneratingBrief: boolean;
  briefError: string | null;
  onGenerateBrief: () => void;
  onSelectCooperative: (row: NormalizedInspectionRow) => void;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({
  analytics,
  brief,
  isGeneratingBrief,
  briefError,
  onGenerateBrief,
  onSelectCooperative,
}) => {
  const notableFindingsRows = useMemo(
    () =>
      sortByPlannedMonth(
        analytics.rows.filter(
          (r) =>
            r.statusCategory === "completed" ||
            r.statusCategory === "in_progress" ||
            (r.observations && r.observations.length > 0) ||
            r.findingCategory === "observation" ||
            r.findingCategory === "critical"
        )
      ),
    [analytics.rows]
  );

  const getActualObservations = (item: NormalizedInspectionRow): string[] =>
    (item.observations ?? []).filter(
      (obs) => obs.trim().length > 0 && !obs.includes("ไม่พบข้อสังเกต")
    );

  return (
    <div className="space-y-7 print:space-y-4">
      {/* AI Brief Banner */}
      <section className="bg-gradient-to-r from-[#172554] via-[#1E3A8A] to-[#1E40AF] rounded-2xl p-6 sm:p-8 text-white shadow-lg space-y-5 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[#FCD34D] text-xs font-semibold backdrop-blur-xs border border-white/20">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>บันทึกสรุปผู้บริหารอัจฉริยะ (AI Executive Brief)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              วิเคราะห์สังเคราะห์ผลการตรวจและประเด็นเร่งด่วนประจำปี 2570
            </h2>
            <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
              ระบบปัญญาประดิษฐ์จะทำการสรุปสาระสำคัญ ร้อยละความก้าวหน้า และข้อเสนอแนะเชิงบริหารจากข้อมูลจริงในรายงานโดยอัตโนมัติ
            </p>
          </div>

          {/* ซ่อนปุ่มสร้างบันทึกสรุปผู้บริหารชั่วคราวตามคำขอ */}
          {false && (
            <button
              type="button"
              onClick={onGenerateBrief}
              disabled={isGeneratingBrief}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold text-[#0F172A] bg-[#FCD34D] hover:bg-[#FDE047] rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isGeneratingBrief ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F172A]" />
                  <span>กำลังสังเคราะห์ข้อมูล...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#0F172A]" />
                  <span>สร้างบันทึกสรุปผู้บริหาร</span>
                </>
              )}
            </button>
          )}
        </div>

        {briefError && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-medium">
            {briefError}
          </div>
        )}

        {brief && (
          <div className="mt-6 pt-6 border-t border-white/20 space-y-6 text-sm bg-black/15 p-6 rounded-xl backdrop-blur-xs">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider text-[#FCD34D] font-bold">
                พาดหัวสรุปผู้บริหาร
              </div>
              <div className="text-base sm:text-lg font-bold text-white leading-snug">
                {brief.headline}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider text-[#FCD34D] font-bold">
                ภาพรวมการดำเนินงาน
              </div>
              <p className="text-[#E2E8F0] leading-relaxed text-xs sm:text-sm">
                {brief.overviewParagraph}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
              <div className="bg-white/10 rounded-xl p-4 border border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-[#FCD34D] uppercase tracking-wide">
                  ประเด็นเด่นประจำรอบ
                </div>
                <ul className="space-y-2 text-xs text-[#F8FAFC]">
                  {brief.keyHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#FCD34D] font-bold">•</span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white/10 rounded-xl p-4 border border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-[#FCA5A5] uppercase tracking-wide">
                  ประเด็นเร่งด่วน / ติดตาม
                </div>
                <ul className="space-y-2 text-xs text-[#F8FAFC]">
                  {brief.priorityAttention.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#FCA5A5] font-bold">•</span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-white/10 rounded-xl p-4 border border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-[#86EFAC] uppercase tracking-wide">
                  ข้อเสนอแนะเชิงบริหาร
                </div>
                <ul className="space-y-2 text-xs text-[#F8FAFC]">
                  {brief.recommendations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#86EFAC] font-bold">•</span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Summary Analytics Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs space-y-3">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wide">
            เป้าหมายการตรวจรวม
          </div>
          <div className="text-3xl font-bold text-[#0F172A] font-mono-num">
            {analytics.totals.target.toLocaleString("th-TH")} <span className="text-base font-normal text-[#64748B]">แห่ง</span>
          </div>
          <p className="text-xs text-[#64748B]">ครอบคลุมสหกรณ์ทุกประเภททั่วจังหวัดแพร่</p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs space-y-3">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wide">
            ดำเนินการตรวจแล้ว
          </div>
          <div className="text-3xl font-bold text-[#15803D] font-mono-num">
            {analytics.totals.completed.toLocaleString("th-TH")} <span className="text-base font-normal text-[#64748B]">แห่ง</span>
          </div>
          <p className="text-xs text-[#64748B]">
            คิดเป็นร้อยละ <strong className="text-[#15803D]">{analytics.totals.completionRate.toFixed(1)}%</strong> ของแผนทั้งหมด
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs space-y-3">
          <div className="text-xs font-bold text-[#64748B] uppercase tracking-wide">
            สหกรณ์ที่พบข้อสังเกต
          </div>
          <div className="text-3xl font-bold text-[#B45309] font-mono-num">
            {analytics.totals.findingCount.toLocaleString("th-TH")} <span className="text-base font-normal text-[#64748B]">แห่ง</span>
          </div>
          <p className="text-xs text-[#64748B]">ต้องติดตามการแก้ไขข้อสังเกตและข้อบกพร่อง</p>
        </div>
      </section>

      {/* Notable Findings Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              รายการสหกรณ์ที่มีผลการตรวจและข้อสังเกตที่สำคัญ
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              สรุปบันทึกการตรวจและประเด็นข้อสังเกตจากผู้ตรวจการสหกรณ์
            </p>
          </div>
          <span className="px-3 py-1 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] rounded-full text-xs font-bold">
            {notableFindingsRows.length} รายการ
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-[#475569] uppercase tracking-wider">
                <th className="py-3.5 px-4 text-center w-16">ลำดับ</th>
                <th className="py-3.5 px-4 text-left">ชื่อสหกรณ์ / ประเภท</th>
                <th className="py-3.5 px-4 text-left">ทีมตรวจ</th>
                <th className="py-3.5 px-4 text-left">สถานะ / วันที่เข้าตรวจ</th>
                <th className="py-3.5 px-4 text-left">สรุปข้อสังเกต / ประเด็นสำคัญ</th>
                <th className="py-3.5 px-4 text-center w-28">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {notableFindingsRows.map((row, idx) => {
                const theme = getTypeTheme(row.inspectionType);
                const actualObs = getActualObservations(row);
                const findingLabel =
                  row.findingRaw !== "-"
                    ? row.findingRaw
                    : FINDING_LABELS[row.findingCategory];

                return (
                  <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors align-top">
                    <td className="py-4 px-4 text-center text-xs text-[#64748B] font-mono-num">
                      {idx + 1}
                    </td>
                    <td className="py-4 px-4 space-y-1">
                      <button
                        type="button"
                        onClick={() => onSelectCooperative(row)}
                        className="text-left font-bold text-[#0F172A] hover:text-[#1E3A8A] hover:underline cursor-pointer transition-colors block"
                      >
                        {row.cooperativeName}
                      </button>
                      <div className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.accentText}`}>
                        <span className={`w-1.5 h-1.5 rounded-xs ${theme.dotBg}`} />
                        <span>{row.inspectionType}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs font-semibold text-[#0F172A]">
                      {row.inspector}
                    </td>
                    <td className="py-4 px-4 text-xs space-y-1">
                      <div className="font-semibold text-[#1E3A8A]">{row.statusRaw}</div>
                      <div className="text-[#64748B] font-mono-num">เข้าตรวจ: {row.inspectDate}</div>
                    </td>
                    <td className="py-4 px-4 text-xs leading-relaxed space-y-1.5 max-w-md">
                      <div
                        className={`font-semibold ${
                          row.findingCategory === "normal" || findingLabel.includes("ไม่พบข้อสังเกต")
                            ? "text-[#15803D]"
                            : row.findingCategory === "critical"
                              ? "text-[#DC2626]"
                              : row.findingCategory === "observation"
                                ? "text-[#B45309]"
                                : "text-[#64748B]"
                        }`}
                      >
                        {findingLabel}
                      </div>
                      {actualObs.length > 0 && (
                        <p className="text-[#334155] line-clamp-2">
                          {actualObs[0]}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onSelectCooperative(row)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg shadow-2xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>รายละเอียด</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
