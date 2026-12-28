export type SheetSourceType = "google-sheets" | "google-drive-excel" | "local-file";

export interface SheetTabRaw {
  title: string;
  rows: string[][];
}

export interface SpreadsheetDocument {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  source: SheetSourceType;
  sheets: SheetTabRaw[];
}

export type ParseMode = "detail" | "summary" | "multi-section-workbook";

export interface ColumnMapping {
  headerRowIndex: number;
  mode: "detail" | "summary";
  inspectionType: number;
  cooperativeName: number;
  status: number;
  finding: number;
  targetCount: number;
  completedCount: number;
  remainingCount: number;
  inspector: number;
  inspectDate: number;
  area: number;
  notes: number;
}

export type OperationStatusCategory = "completed" | "in_progress" | "pending";
export type FindingCategory = "normal" | "observation" | "critical" | "uninspected";

export interface NormalizedInspectionRow {
  id: string;
  rowNumber: number;
  inspectionType: string;
  cooperativeName: string;
  area: string;
  plannedMonth?: string;
  statusRaw: string;
  statusCategory: OperationStatusCategory;
  findingRaw: string;
  findingCategory: FindingCategory;
  observations?: string[];
  targetCount: number;
  completedCount: number;
  remainingCount: number;
  inspector: string;
  teamMembers?: Array<{ name: string; role: string }>;
  inspectDate: string;
  notes: string;
  attachmentLink?: string;
}

export interface InspectionTypeSummary {
  typeName: string;
  target: number;
  completed: number;
  inProgress: number;
  pending: number;
  remaining: number;
  completionRate: number;
  normalCount: number;
  observationCount: number;
  criticalCount: number;
  findingCount: number;
}

export interface FindingsSummaryItem {
  key: FindingCategory;
  label: string;
  count: number;
  percentage: number;
}

export interface MonthlyScheduleItem {
  month: string;
  planned: number;
  completed: number;
}

export interface TeamRosterGroup {
  teamName: string;
  members: Array<{
    name: string;
    role: string;
  }>;
}

export interface InspectionAnalytics {
  mode: ParseMode;
  organizationName?: string;
  fiscalTitle?: string;
  headers: string[];
  mapping: ColumnMapping;
  rows: NormalizedInspectionRow[];
  totals: {
    target: number;
    completed: number;
    inProgress: number;
    pending: number;
    remaining: number;
    completionRate: number;
    normalCount: number;
    observationCount: number;
    criticalCount: number;
    findingCount: number;
  };
  byType: InspectionTypeSummary[];
  findingsBreakdown: FindingsSummaryItem[];
  monthlySchedule: MonthlyScheduleItem[];
  teamRoster: TeamRosterGroup[];
}

export interface ExecutiveBrief {
  headline: string;
  overviewParagraph: string;
  keyHighlights: string[];
  priorityAttention: string[];
  recommendations: string[];
}

export interface ExternalObservationIssue {
  issueNumber: number;
  issueName: string;
  description: string;
  links?: string[];
}

export interface ExternalObservationRecord {
  id: number;
  cooperative: string;
  officer: string;
  group: string;
  selectedIssues: string;
  status: string;
  action: string;
  receivedDate: string;
  daysCount: string;
  receivedFixDate: string;
  noObservation: boolean;
  groupNotification: string;
  fixNote: string;
  issues: ExternalObservationIssue[];
}

export interface ExternalDeficiencyExtra {
  label: string;
  value: string;
}

export interface ExternalDeficiencyRecord {
  no: string;
  fiscalYear: string;
  cooperative: string;
  orderNo: string;
  orderDate: string;
  caseDescription: string;
  status: string;
  remark: string;
  extras: ExternalDeficiencyExtra[];
}

export interface ExternalAuditDataResponse {
  observations: ExternalObservationRecord[];
  deficiencies: ExternalDeficiencyRecord[];
  fetchedAt: string;
  sources: {
    observationsOk: boolean;
    deficienciesOk: boolean;
    observationsError?: string;
    deficienciesError?: string;
  };
}

