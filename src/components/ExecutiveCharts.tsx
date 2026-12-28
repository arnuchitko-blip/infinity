import React from "react";
import type {
  FindingsSummaryItem,
  InspectionTypeSummary,
  MonthlyScheduleItem,
} from "../types/inspection";

export const TYPE_THEMES: Record<
  string,
  {
    accentText: string;
    barBg: string;
    topBorder: string;
    headerBg: string;
    border: string;
    softSurface: string;
    dotBg: string;
  }
> = {
  ตรวจสอบโดยทีมระดับจังหวัด: {
    accentText: "text-[#0F766E]",
    barBg: "bg-[#0F766E]",
    topBorder: "border-t-[#0F766E]",
    headerBg: "bg-[#F0FDFA]",
    border: "border-[#CCFBF1]",
    softSurface: "bg-[#F5FFFD]",
    dotBg: "bg-[#0F766E]",
  },
  ตรวจตามคำสั่งนายทะเบียนสหกรณ์: {
    accentText: "text-[#B45309]",
    barBg: "bg-[#D97706]",
    topBorder: "border-t-[#D97706]",
    headerBg: "bg-[#FFFBEB]",
    border: "border-[#FDE68A]",
    softSurface: "bg-[#FEFDF6]",
    dotBg: "bg-[#D97706]",
  },
  ตรวจทานหนี้: {
    accentText: "text-[#1E3A8A]",
    barBg: "bg-[#1E3A8A]",
    topBorder: "border-t-[#1E3A8A]",
    headerBg: "bg-[#EFF6FF]",
    border: "border-[#BFDBFE]",
    softSurface: "bg-[#F8FAFF]",
    dotBg: "bg-[#1E3A8A]",
  },
};

export function getTypeTheme(typeName: string) {
  return (
    TYPE_THEMES[typeName] ?? {
      accentText: "text-[#1E3A8A]",
      barBg: "bg-[#1E3A8A]",
      topBorder: "border-t-[#1E3A8A]",
      headerBg: "bg-[#EFF6FF]",
      border: "border-[#E2E8F0]",
      softSurface: "bg-[#F8FAFC]",
      dotBg: "bg-[#1E3A8A]",
    }
  );
}

interface CompletionByTypeChartProps {
  items: InspectionTypeSummary[];
  selectedType: string;
  onSelectType: (typeName: string) => void;
}

export const CompletionByTypeChart: React.FC<CompletionByTypeChartProps> = ({
  items,
  selectedType,
  onSelectType,
}) => {
  if (items.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-[#64748B]">
        ยังไม่มีข้อมูลประเภทการตรวจสำหรับแสดงแผนภูมิ
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const theme = getTypeTheme(item.typeName);
        const isSelected = selectedType === item.typeName;

        return (
          <button
            key={item.typeName}
            type="button"
            onClick={() => onSelectType(isSelected ? "all" : item.typeName)}
            className={`w-full text-left p-4 rounded-lg border transition-colors ${
              isSelected
                ? `${theme.border} ${theme.softSurface}`
                : "border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
            }`}
          >
            <div className="flex items-baseline justify-between gap-4 mb-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${theme.dotBg}`} />
                <span className="text-sm font-semibold text-[#0F172A] truncate">
                  {item.typeName}
                </span>
              </div>
              <div className="flex items-baseline gap-3 shrink-0">
                <span className="text-xs text-[#64748B] font-mono-num">
                  {item.completed.toLocaleString("th-TH")} / {item.target.toLocaleString("th-TH")} แห่ง
                </span>
                <span className={`text-sm font-bold font-mono-num w-14 text-right ${theme.accentText}`}>
                  {item.completionRate.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="w-full h-2.5 bg-[#E2E8F0] rounded-sm overflow-hidden">
              <div
                className={`h-full ${theme.barBg} transition-all duration-300`}
                style={{ width: `${Math.min(100, Math.max(0, item.completionRate))}%` }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};

interface FindingsBreakdownChartProps {
  items: FindingsSummaryItem[];
}

const FINDING_COLOR_MAP: Record<FindingsSummaryItem["key"], string> = {
  normal: "bg-[#16A34A]",
  observation: "bg-[#F59E0B]",
  critical: "bg-[#DC2626]",
  uninspected: "bg-[#CBD5E1]",
};

export const FindingsBreakdownChart: React.FC<FindingsBreakdownChartProps> = ({ items }) => {
  const totalCount = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="space-y-5 print:space-y-3">
      <div>
        <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] mb-2.5 print:mb-1.5">
          <span className="font-medium">สัดส่วนผลการตรวจทั้งหมด</span>
          <span className="font-mono-num font-semibold text-[#334155] whitespace-nowrap">
            รวม {totalCount.toLocaleString("th-TH")} แห่ง
          </span>
        </div>
        <div className="w-full h-3.5 print:h-2.5 bg-[#F1F5F9] rounded-sm overflow-hidden flex border border-[#E2E8F0]">
          {items.map((item) =>
            item.percentage > 0 ? (
              <div
                key={item.key}
                className={`${FINDING_COLOR_MAP[item.key]} h-full transition-all duration-300`}
                style={{ width: `${item.percentage}%` }}
                title={`${item.label}: ${item.count.toLocaleString("th-TH")} (${item.percentage.toFixed(1)}%)`}
              />
            ) : null
          )}
        </div>
      </div>

      <div className="divide-y divide-[#F1F5F9] border-t border-[#E2E8F0]">
        {items.map((item) => (
          <div key={item.key} className="py-3 print:py-2 flex items-center justify-between gap-4 print:gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-xs shrink-0 ${FINDING_COLOR_MAP[item.key]}`}
                aria-hidden="true"
              />
              <span className="text-sm print:text-xs text-[#334155] leading-snug">{item.label}</span>
            </div>
            <div className="flex items-baseline gap-4 print:gap-2 shrink-0">
              <span className="text-sm print:text-xs font-semibold text-[#0F172A] font-mono-num w-10 print:w-7 text-right">
                {item.count.toLocaleString("th-TH")}
              </span>
              <span className="text-xs print:text-[11px] text-[#64748B] font-mono-num w-14 print:w-11 text-right">
                {item.percentage.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface MonthlyScheduleStripProps {
  items: MonthlyScheduleItem[];
  selectedMonth?: string;
  onSelectMonth?: (month: string) => void;
  barColorClass?: string;
}

export const MonthlyScheduleStrip: React.FC<MonthlyScheduleStripProps> = ({
  items,
  selectedMonth = "all",
  onSelectMonth,
  barColorClass = "bg-[#1E3A8A]",
}) => {
  if (items.length === 0) return null;
  const maxPlanned = Math.max(1, ...items.map((i) => i.planned));
  const maxBarHeight = 46;

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 print:grid-cols-12 gap-3 print:gap-1.5 pt-1">
      {items.map((item) => {
        const plannedHeight = Math.min(
          maxBarHeight,
          Math.max(8, Math.round((item.planned / maxPlanned) * maxBarHeight))
        );
        const completedHeight =
          item.planned > 0
            ? Math.min(plannedHeight, Math.round((item.completed / item.planned) * plannedHeight))
            : 0;
        const hasPlanned = item.planned > 0;
        const isSelected = selectedMonth === item.month;

        return (
          <button
            key={item.month}
            type="button"
            onClick={() => onSelectMonth?.(item.month)}
            className={`flex flex-col items-center justify-between gap-1 border rounded-xl p-2.5 transition-all cursor-pointer text-left h-[116px] overflow-hidden ${
              isSelected
                ? "border-[#1E3A8A] bg-[#EFF6FF] ring-2 ring-[#1E3A8A]/30 shadow-xs"
                : hasPlanned
                  ? "border-[#CBD5E1] bg-white hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9]"
            }`}
            title={`คลิกเพื่อดูรายละเอียดเดือน ${item.month}: แผน ${item.planned} แห่ง · ตรวจแล้ว ${item.completed} แห่ง`}
          >
            {/* Top Month Label */}
            <span
              className={`text-xs font-bold leading-none whitespace-nowrap shrink-0 ${
                isSelected ? "text-[#1E3A8A]" : hasPlanned ? "text-[#0F172A]" : "text-[#64748B]"
              }`}
            >
              {item.month}
            </span>

            {/* Middle Vertical Bar */}
            <div className="h-[54px] flex items-end justify-center w-full border-b border-[#E2E8F0] pb-1 overflow-hidden shrink-0">
              {hasPlanned ? (
                <div
                  className="w-5 bg-[#E2E8F0] border border-[#CBD5E1] rounded-t-xs overflow-hidden flex flex-col justify-end"
                  style={{ height: `${plannedHeight}px` }}
                >
                  {completedHeight > 0 && (
                    <div
                      className={`w-full ${barColorClass}`}
                      style={{ height: `${completedHeight}px` }}
                    />
                  )}
                </div>
              ) : (
                <div className="w-5 h-1 rounded-full bg-[#E2E8F0]" />
              )}
            </div>

            {/* Bottom Ratio text */}
            <span
              className={`text-[11px] font-mono-num leading-none whitespace-nowrap shrink-0 ${
                item.completed > 0
                  ? "font-bold text-[#15803D]"
                  : hasPlanned
                    ? "font-medium text-[#475569]"
                    : "text-[#94A3B8]"
              }`}
            >
              {item.completed}/{item.planned}
            </span>
          </button>
        );
      })}
    </div>
  );
};
