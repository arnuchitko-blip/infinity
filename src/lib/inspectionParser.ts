import type {
  ColumnMapping,
  FindingCategory,
  FindingsSummaryItem,
  InspectionAnalytics,
  InspectionTypeSummary,
  MonthlyScheduleItem,
  NormalizedInspectionRow,
  OperationStatusCategory,
  SpreadsheetDocument,
  TeamRosterGroup,
} from "../types/inspection";

const HEADER_KEYWORDS: Record<keyof Omit<ColumnMapping, "headerRowIndex" | "mode">, string[]> = {
  inspectionType: [
    "ประเภทการตรวจ",
    "ประเภทตรวจ",
    "ประเภท",
    "ชนิดการตรวจ",
    "หัวข้อการตรวจ",
    "ลักษณะการตรวจ",
    "หมวดการตรวจ",
    "inspection type",
    "type",
  ],
  cooperativeName: [
    "ชื่อสหกรณ์",
    "สหกรณ์",
    "สถาบันเกษตรกร",
    "กลุ่มเกษตรกร",
    "หน่วยงาน",
    "ชื่อสถาบัน",
    "ปีงบประมาณ",
    "cooperative",
    "name",
  ],
  status: [
    "ผลการดำเนินการ",
    "สถานะการดำเนิน",
    "สถานะ",
    "ความก้าวหน้า",
    "การดำเนินการ",
    "สถานภาพ",
    "progress",
    "status",
  ],
  finding: [
    "ผลการตรวจ",
    "ผลตรวจ",
    "สรุปผล",
    "ข้อค้นพบ",
    "ข้อสังเกต",
    "ข้อบกพร่อง",
    "ผลประเมิน",
    "ประเด็น",
    "finding",
    "result",
  ],
  targetCount: ["เป้าหมาย", "แผน", "ทั้งหมด", "จำนวนที่ต้องตรวจ", "ที่ต้องตรวจ", "target", "plan"],
  completedCount: ["ดำเนินการแล้ว", "ตรวจแล้ว", "เสร็จสิ้น", "ผลดำเนินการ", "จำนวนที่ตรวจ", "completed", "done"],
  remainingCount: ["คงเหลือ", "ค้างตรวจ", "ยังไม่ตรวจ", "ระหว่างดำเนินการ", "remaining", "pending"],
  inspector: ["ผู้ตรวจ", "คณะผู้ตรวจ", "ทีมตรวจ", "ชุดตรวจ", "เจ้าหน้าที่", "ผู้รับผิดชอบ", "inspector"],
  inspectDate: ["วันที่เข้าตรวจ", "วันที่ตรวจ", "วันที่", "ระยะเวลา", "date"],
  area: ["อำเภอ", "จังหวัด", "พื้นที่", "เขต", "กลุ่มส่งเสริม", "เขตตรวจ", "area", "district"],
  notes: ["หมายเหตุ", "รายละเอียด", "ข้อเสนอแนะ", "บันทึก", "แนวทางแก้ไข", "note", "remark"],
};

function cleanCell(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumeric(value: string): number {
  const cleaned = value.replace(/[,%\s]/g, "");
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

const THAI_FULL_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const EN_MONTH_TO_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const TH_SHORT_TO_FULL_MONTH: Record<string, string> = {
  "ม.ค.": "มกราคม",
  "มค.": "มกราคม",
  "ม.ค": "มกราคม",
  "ก.พ.": "กุมภาพันธ์",
  "กพ.": "กุมภาพันธ์",
  "ก.พ": "กุมภาพันธ์",
  "มี.ค.": "มีนาคม",
  "มีค.": "มีนาคม",
  "มี.ค": "มีนาคม",
  "เม.ย.": "เมษายน",
  "เมย.": "เมษายน",
  "เม.ย": "เมษายน",
  "พ.ค.": "พฤษภาคม",
  "พค.": "พฤษภาคม",
  "พ.ค": "พฤษภาคม",
  "มิ.ย.": "มิถุนายน",
  "มิย.": "มิถุนายน",
  "มิ.ย": "มิถุนายน",
  "ก.ค.": "กรกฎาคม",
  "กค.": "กรกฎาคม",
  "ก.ค": "กรกฎาคม",
  "ส.ค.": "สิงหาคม",
  "สค.": "สิงหาคม",
  "ส.ค": "สิงหาคม",
  "ก.ย.": "กันยายน",
  "กย.": "กันยายน",
  "ก.ย": "กันยายน",
  "ต.ค.": "ตุลาคม",
  "ตค.": "ตุลาคม",
  "ต.ค": "ตุลาคม",
  "พ.ย.": "พฤศจิกายน",
  "พย.": "พฤศจิกายน",
  "พ.ย": "พฤศจิกายน",
  "ธ.ค.": "ธันวาคม",
  "ธค.": "ธันวาคม",
  "ธ.ค": "ธันวาคม",
};

function toThaiBuddhistYear(rawYear: number): number {
  if (rawYear < 100) return 2500 + rawYear;
  if (rawYear < 2400) return rawYear + 543;
  return rawYear;
}

export function formatThaiDateText(value: string): string {
  const text = cleanCell(value);
  if (!text || text === "-") return text;

  // 1) "2 Dec 2569" / "02 December 2026"
  let formatted = text.replace(
    /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{2,4})\b/gi,
    (_m, d, mon, y) => {
      const idx = EN_MONTH_TO_INDEX[String(mon).toLowerCase()];
      if (idx === undefined) return _m;
      return `${Number(d)} ${THAI_FULL_MONTHS[idx]} ${toThaiBuddhistYear(Number(y))}`;
    }
  );

  // 2) "Dec 2, 2569"
  formatted = formatted.replace(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{2,4})\b/gi,
    (_m, mon, d, y) => {
      const idx = EN_MONTH_TO_INDEX[String(mon).toLowerCase()];
      if (idx === undefined) return _m;
      return `${Number(d)} ${THAI_FULL_MONTHS[idx]} ${toThaiBuddhistYear(Number(y))}`;
    }
  );

  // 3) ISO "2569-12-02" or "2026-12-02"
  formatted = formatted.replace(
    /\b(\d{4})-(\d{1,2})-(\d{1,2})(?:T[^\s]*)?\b/g,
    (_m, y, m, d) => {
      const monthIdx = Number(m) - 1;
      if (monthIdx < 0 || monthIdx > 11) return _m;
      return `${Number(d)} ${THAI_FULL_MONTHS[monthIdx]} ${toThaiBuddhistYear(Number(y))}`;
    }
  );

  // 4) Slash/dash "2/12/2569" or "02-12-2026"
  formatted = formatted.replace(
    /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/g,
    (_m, d, m, y) => {
      const monthIdx = Number(m) - 1;
      if (monthIdx < 0 || monthIdx > 11) return _m;
      return `${Number(d)} ${THAI_FULL_MONTHS[monthIdx]} ${toThaiBuddhistYear(Number(y))}`;
    }
  );

  // 5) Thai abbreviated month + 4-digit year (e.g., "เลื่อนเป็น มค. 2569" -> "เลื่อนเป็น มกราคม 2569")
  formatted = formatted.replace(
    /(ม\.?ค\.?|ก\.?พ\.?|มี\.?ค\.?|เม\.?ย\.?|พ\.?ค\.?|มิ\.?ย\.?|ก\.?ค\.?|ส\.?ค\.?|ก\.?ย\.?|ต\.?ค\.?|พ\.?ย\.?|ธ\.?ค\.?)\s+(\d{4})/g,
    (m, shortMon, y) => {
      const fullMon = TH_SHORT_TO_FULL_MONTH[shortMon];
      if (!fullMon) return m;
      return `${fullMon} ${toThaiBuddhistYear(Number(y))}`;
    }
  );

  return formatted;
}

function matchesAny(text: string, patterns: string[]): boolean {
  const lower = text.toLowerCase();
  return patterns.some((p) => lower.includes(p.toLowerCase()));
}

function normalizeSectionTypeName(rawTitle: string): string {
  const cleaned = cleanCell(rawTitle)
    .replace(/^แผนการตรวจการสหกรณ์/i, "ตรวจการสหกรณ์")
    .replace(/ประจำปีงบประมาณ.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.includes("ทีมตรวจสอบ") || cleaned.includes("ทีมระดับจังหวัด")) {
    return "ตรวจสอบโดยทีมระดับจังหวัด";
  }
  if (cleaned.includes("คำสั่งนายทะเบียน")) {
    return "ตรวจตามคำสั่งนายทะเบียนสหกรณ์";
  }
  if (cleaned.includes("สอบทานหนี้") || cleaned.includes("ยอดภาระผูกพัน") || cleaned.includes("ตรวจทานหนี้")) {
    return "ตรวจทานหนี้";
  }
  return cleaned || rawTitle;
}

function matchFindingsSectionKey(rawTitle: string): string {
  const cleaned = cleanCell(rawTitle);
  if (cleaned.includes("ระดับจังหวัด") || cleaned.includes("ทีมตรวจสอบ")) {
    return "ตรวจสอบโดยทีมระดับจังหวัด";
  }
  if (cleaned.includes("คำสั่งนายทะเบียน")) {
    return "ตรวจตามคำสั่งนายทะเบียนสหกรณ์";
  }
  if (cleaned.includes("สอบทานหนี้") || cleaned.includes("ภาระผูกพัน") || cleaned.includes("ตรวจทานหนี้")) {
    return "ตรวจทานหนี้";
  }
  return normalizeSectionTypeName(cleaned);
}

function parseTeamRosterSheet(rows: string[][]): TeamRosterGroup[] {
  const headerIdx = rows.findIndex(
    (r) =>
      r.some((c) => cleanCell(c).includes("ชื่อ")) &&
      r.some((c) => cleanCell(c).includes("ทีม"))
  );
  if (headerIdx === -1) return [];

  const header = rows[headerIdx].map(cleanCell);
  const nameCol = header.findIndex((h) => h.includes("ชื่อ"));
  const roleCol = header.findIndex((h) => h.includes("ตำแหน่ง"));
  const teamCol = header.findIndex((h) => h.includes("ทีม"));
  if (nameCol === -1 || teamCol === -1) return [];

  const groups = new Map<string, Array<{ name: string; role: string }>>();
  for (const row of rows.slice(headerIdx + 1)) {
    const name = cleanCell(row[nameCol]);
    const team = cleanCell(row[teamCol]);
    const role = roleCol >= 0 ? cleanCell(row[roleCol]) : "";
    if (!name || !team) continue;
    const list = groups.get(team) ?? [];
    list.push({ name, role: role || "-" });
    groups.set(team, list);
  }

  return Array.from(groups.entries()).map(([teamName, members]) => ({
    teamName,
    members,
  }));
}

function parseFindingsLookup(
  doc: SpreadsheetDocument
): Map<string, { team: string; observations: string[]; attachmentLink?: string }> {
  const lookup = new Map<string, { team: string; observations: string[]; attachmentLink?: string }>();

  for (const sheet of doc.sheets) {
    const hasFindingsHeader = sheet.rows.some((r) =>
      r.some((c) => cleanCell(c).includes("ข้อสังเกต") || cleanCell(c).includes("เอกสารแนบ"))
    );
    if (!hasFindingsHeader) continue;

    let currentType = "";
    let obsIndices: number[] = [];
    let teamCol = -1;
    let attachCol = -1;

    for (const row of sheet.rows) {
      const firstCell = cleanCell(row[0]);
      const obsColMatches = row.filter((c) =>
        /^ข้อสังเกต(?:\s*\d+)?$/i.test(cleanCell(c))
      ).length;
      const hasTeamHeader = row.some((c) => {
        const v = cleanCell(c);
        return v === "ทีมตรวจ" || v === "ชุดตรวจ";
      });
      const hasObsHeader = obsColMatches >= 1 && (obsColMatches >= 2 || hasTeamHeader);
      if (hasObsHeader) {
        currentType = matchFindingsSectionKey(firstCell);
        obsIndices = row
          .map((c, idx) =>
            /^ข้อสังเกต(?:\s*\d+)?$/i.test(cleanCell(c)) ? idx : -1
          )
          .filter((idx) => idx >= 0);
        teamCol = row.findIndex((c) => {
          const val = cleanCell(c);
          return val === "ทีมตรวจ" || val === "ชุดตรวจ";
        });
        attachCol = row.findIndex((c) => {
          const val = cleanCell(c);
          return val.includes("เอกสารแนบ") || val.includes("ลิงก์") || val.includes("เอกสาร");
        });
        continue;
      }

      if (!currentType || !firstCell) continue;

      const observations = obsIndices
        .map((idx) => cleanCell(row[idx]))
        .filter((val) => val.length > 0);
      const team = teamCol >= 0 ? cleanCell(row[teamCol]) : "";
      let attachmentLink = attachCol >= 0 ? cleanCell(row[attachCol]) : "";
      if (attachmentLink && !attachmentLink.startsWith("http://") && !attachmentLink.startsWith("https://")) {
        // if raw cell contains url text
        const urlMatch = attachmentLink.match(/(https?:\/\/[^\s]+)/);
        if (urlMatch?.[1]) attachmentLink = urlMatch[1];
      }

      const key = `${currentType}::${firstCell}`;
      lookup.set(key, { team, observations, attachmentLink: attachmentLink || undefined });
    }
  }

  return lookup;
}

export function isMultiSectionCooperativeWorkbook(doc: SpreadsheetDocument): boolean {
  return doc.sheets.some((sheet) => {
    const planTitleMatches = sheet.rows.filter((r) =>
      cleanCell(r[0]).startsWith("แผนการตรวจ")
    ).length;
    const hasStatusCol = sheet.rows.some((r) =>
      r.some((c) => cleanCell(c) === "สถานะ")
    );
    return planTitleMatches >= 2 || (planTitleMatches >= 1 && hasStatusCol);
  });
}

export function parseCooperativeWorkbook(doc: SpreadsheetDocument): InspectionAnalytics | null {
  const planSheet = doc.sheets.find((sheet) =>
    sheet.rows.some((r) => cleanCell(r[0]).startsWith("แผนการตรวจ"))
  );
  if (!planSheet) return null;

  const findingsLookup = parseFindingsLookup(doc);
  const teamSheet = doc.sheets.find((s) => s.title.includes("ทีม"));
  const teamRoster = teamSheet ? parseTeamRosterSheet(teamSheet.rows) : [];

  const rows = planSheet.rows;
  let organizationName = "";
  let fiscalTitle = "";
  let currentTypeName = "ตรวจการสหกรณ์";
  let monthCols: Array<{ idx: number; label: string }> = [];
  let teamCol = -1;
  let dateCol = -1;
  let statusCol = -1;
  let nameCol = 1;
  let inTable = false;

  const normalizedRows: NormalizedInspectionRow[] = [];
  const monthCounter = new Map<string, { planned: number; completed: number }>();

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const col0 = cleanCell(row[0]);
    const col1 = cleanCell(row[1]);

    if (col0.startsWith("แผนการตรวจ")) {
      if (!fiscalTitle) fiscalTitle = col0;
      currentTypeName = normalizeSectionTypeName(col0);
      inTable = false;
      continue;
    }

    if (col0.startsWith("สำนักงาน") && !organizationName) {
      organizationName = col0;
      continue;
    }

    // Detect main header row ("ที่" + "ปีงบประมาณ..." or "สถานะ")
    if (col0 === "ที่" && row.some((c) => cleanCell(c) === "สถานะ")) {
      nameCol = 1;
      teamCol = row.findIndex((c) => cleanCell(c).includes("ทีมตรวจ"));
      dateCol = row.findIndex((c) => cleanCell(c).includes("วันที่"));
      statusCol = row.findIndex((c) => cleanCell(c) === "สถานะ");

      // Check next row for month names
      const nextRow = rows[r + 1] ?? [];
      const detectedMonths: Array<{ idx: number; label: string }> = [];
      for (let c = 2; c < nextRow.length; c++) {
        const mLabel = cleanCell(nextRow[c]);
        if (mLabel && /(ต\.ค|พ\.ย|ธ\.ค|ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย)/.test(mLabel)) {
          detectedMonths.push({ idx: c, label: mLabel });
          if (!monthCounter.has(mLabel)) {
            monthCounter.set(mLabel, { planned: 0, completed: 0 });
          }
        }
      }
      if (detectedMonths.length > 0) {
        monthCols = detectedMonths;
        r += 1; // skip month sub-header row
      }
      inTable = true;
      continue;
    }

    if (!inTable) continue;

    // Stop or skip empty rows
    const rowNumVal = parseNumeric(col0);
    if (!col1 || rowNumVal <= 0) {
      continue;
    }

    const plannedMonths = monthCols
      .filter((m) => cleanCell(row[m.idx]) === "1" || cleanCell(row[m.idx]).toLowerCase() === "x")
      .map((m) => m.label);
    const plannedMonth = plannedMonths.join(", ") || "-";

    const teamRaw = teamCol >= 0 ? cleanCell(row[teamCol]) : "";
    const dateRaw = dateCol >= 0 ? formatThaiDateText(cleanCell(row[dateCol])) : "";
    const statusCell = statusCol >= 0 ? formatThaiDateText(cleanCell(row[statusCol])) : "";

    let statusCategory: OperationStatusCategory = "pending";
    let statusRaw = "รอดำเนินการตามแผน";

    if (
      statusCell.includes("ดำเนินการแล้ว") ||
      statusCell.includes("เสร็จ") ||
      statusCell.includes("ตรวจแล้ว")
    ) {
      statusCategory = "completed";
      statusRaw = statusCell;
    } else if (dateRaw.includes("เลื่อน") || statusCell.includes("เลื่อน") || statusCell.includes("กำลัง")) {
      statusCategory = "in_progress";
      statusRaw = dateRaw.includes("เลื่อน") ? dateRaw : statusCell || "อยู่ระหว่างดำเนินการ";
    } else if (statusCell) {
      statusCategory = classifyOperationStatus(statusCell, "");
      statusRaw = statusCell;
    }

    for (const m of plannedMonths) {
      const prev = monthCounter.get(m) ?? { planned: 0, completed: 0 };
      prev.planned += 1;
      if (statusCategory === "completed") prev.completed += 1;
      monthCounter.set(m, prev);
    }

    const findingEntry = findingsLookup.get(`${currentTypeName}::${col1}`);
    const observations = findingEntry?.observations ?? [];

    let findingCategory: FindingCategory = "uninspected";
    let findingRaw = "รอดำเนินการตรวจ";

    if (observations.length > 0) {
      const joinedObs = observations.join(" ");
      if (joinedObs.includes("ไม่พบข้อสังเกต")) {
        findingCategory = "normal";
        findingRaw = "ปกติ (ไม่พบข้อสังเกต)";
      } else if (
        joinedObs.includes("ไม่เป็นไปตามข้อบังคับ") ||
        joinedObs.includes("บกพร่อง") ||
        joinedObs.includes("ทุจริต")
      ) {
        findingCategory = "critical";
        findingRaw = `พบข้อสังเกตสำคัญ (${observations.length} ประเด็น)`;
      } else {
        findingCategory = "observation";
        findingRaw = `พบข้อสังเกต (${observations.length} ประเด็น)`;
      }
    } else if (statusCategory === "completed") {
      findingCategory = "normal";
      findingRaw = "ตรวจแล้ว (ปกติ / รอบันทึกข้อสังเกต)";
    } else if (statusCategory === "in_progress") {
      findingCategory = "uninspected";
      findingRaw = statusRaw;
    }

    const teamDisplay = teamRaw
      ? /^\d+$/.test(teamRaw)
        ? `ทีมที่ ${teamRaw}`
        : teamRaw
      : findingEntry?.team || "-";

    const matchedTeam = teamRoster.find(
      (t) =>
        t.teamName === teamDisplay ||
        (/^\d+$/.test(teamRaw) && t.teamName.includes(teamRaw))
    );

    const notesText =
      observations.length > 0 && !observations[0].includes("ไม่พบข้อสังเกต")
        ? observations.join(" · ")
        : dateRaw.includes("เลื่อน")
          ? dateRaw
          : "";

    normalizedRows.push({
      id: `wb-${r + 1}`,
      rowNumber: r + 1,
      inspectionType: currentTypeName,
      cooperativeName: col1,
      area: organizationName || "สำนักงานสหกรณ์จังหวัดแพร่",
      plannedMonth,
      statusRaw,
      statusCategory,
      findingRaw,
      findingCategory,
      observations,
      targetCount: 1,
      completedCount: statusCategory === "completed" ? 1 : 0,
      remainingCount: statusCategory === "completed" ? 0 : 1,
      inspector: teamDisplay,
      teamMembers: matchedTeam?.members,
      inspectDate: dateRaw && !dateRaw.includes("เลื่อน") ? dateRaw : "-",
      notes: notesText,
      attachmentLink: findingEntry?.attachmentLink,
    });
  }

  if (normalizedRows.length === 0) return null;

  const summary = aggregateRows(normalizedRows, "detail");

  return {
    mode: "multi-section-workbook",
    organizationName: organizationName || "สำนักงานสหกรณ์จังหวัดแพร่",
    fiscalTitle: fiscalTitle || "รายงานผลการตรวจการสหกรณ์",
    headers: ["ประเภทการตรวจ", "ชื่อสหกรณ์", "เดือนตามแผน", "ทีมตรวจ", "วันที่เข้าตรวจ", "สถานะ", "ผลการตรวจ"],
    mapping: {
      headerRowIndex: 2,
      mode: "detail",
      inspectionType: 0,
      cooperativeName: nameCol,
      status: statusCol,
      finding: -1,
      targetCount: -1,
      completedCount: -1,
      remainingCount: -1,
      inspector: teamCol,
      inspectDate: dateCol,
      area: -1,
      notes: -1,
    },
    rows: normalizedRows,
    ...summary,
    monthlySchedule: Array.from(monthCounter.entries()).map(([month, counts]) => ({
      month,
      planned: counts.planned,
      completed: counts.completed,
    })),
    teamRoster,
  };
}

export function detectColumnMappingHeuristic(rows: string[][]): ColumnMapping {
  const scanLimit = Math.min(rows.length, 15);
  let bestRowIdx = 0;
  let bestScore = -1;

  for (let r = 0; r < scanLimit; r++) {
    const row = rows[r] ?? [];
    const nonEmptyCount = row.filter((c) => cleanCell(c).length > 0).length;
    if (nonEmptyCount < 2) continue;

    let score = 0;
    for (const cell of row) {
      const val = cleanCell(cell);
      if (!val) continue;
      for (const patterns of Object.values(HEADER_KEYWORDS)) {
        if (matchesAny(val, patterns)) {
          score += 3;
          break;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }

  const headerRow = rows[bestRowIdx] ?? [];
  const usedCols = new Set<number>();

  const findColumn = (key: keyof Omit<ColumnMapping, "headerRowIndex" | "mode">): number => {
    const patterns = HEADER_KEYWORDS[key];
    for (const pattern of patterns) {
      for (let c = 0; c < headerRow.length; c++) {
        if (usedCols.has(c)) continue;
        const header = cleanCell(headerRow[c]).toLowerCase();
        if (!header) continue;
        if (header === pattern.toLowerCase() || header.includes(pattern.toLowerCase())) {
          usedCols.add(c);
          return c;
        }
      }
    }
    return -1;
  };

  const inspectionType = findColumn("inspectionType");
  const cooperativeName = findColumn("cooperativeName");
  const status = findColumn("status");
  const finding = findColumn("finding");
  const targetCount = findColumn("targetCount");
  const completedCount = findColumn("completedCount");
  const remainingCount = findColumn("remainingCount");
  const area = findColumn("area");
  const inspector = findColumn("inspector");
  const inspectDate = findColumn("inspectDate");
  const notes = findColumn("notes");

  const hasSummaryCounts = targetCount !== -1 && completedCount !== -1;
  const mode = hasSummaryCounts && cooperativeName === -1 ? "summary" : "detail";

  return {
    headerRowIndex: bestRowIdx,
    mode,
    inspectionType,
    cooperativeName,
    status,
    finding,
    targetCount,
    completedCount,
    remainingCount,
    inspector,
    inspectDate,
    area,
    notes,
  };
}

export function classifyOperationStatus(
  statusRaw: string,
  findingRaw: string,
  targetCount = 1,
  completedCount = 0
): OperationStatusCategory {
  if (completedCount > 0 && targetCount > 0) {
    return completedCount >= targetCount ? "completed" : "in_progress";
  }

  const combined = `${statusRaw} ${findingRaw}`.toLowerCase();
  if (
    matchesAny(combined, [
      "ยังไม่",
      "ยังไม่ได้",
      "รอดำเนินการ",
      "รอตรวจ",
      "ค้างตรวจ",
      "ตามแผน",
      "pending",
      "not started",
      "0%",
    ])
  ) {
    return "pending";
  }

  if (
    matchesAny(combined, [
      "อยู่ระหว่าง",
      "กำลัง",
      "ติดตาม",
      "เลื่อน",
      "บางส่วน",
      "รอผล",
      "in progress",
      "ongoing",
    ])
  ) {
    return "in_progress";
  }

  if (
    matchesAny(combined, [
      "ดำเนินการแล้ว",
      "ตรวจแล้ว",
      "เสร็จสิ้น",
      "เสร็จแล้ว",
      "เรียบร้อย",
      "ปกติ",
      "ครบถ้วน",
      "ผ่าน",
      "พบข้อบกพร่อง",
      "มีข้อสังเกต",
      "แนะนำ",
      "completed",
      "done",
      "yes",
      "✓",
      "100%",
    ])
  ) {
    return "completed";
  }

  if (findingRaw.trim().length > 0) {
    return "completed";
  }

  return "pending";
}

export function classifyFinding(
  findingRaw: string,
  notesRaw: string,
  statusCategory: OperationStatusCategory
): FindingCategory {
  if (statusCategory === "pending" && !findingRaw.trim()) {
    return "uninspected";
  }

  const text = `${findingRaw} ${notesRaw}`.toLowerCase();

  if (
    matchesAny(text, [
      "บกพร่อง",
      "ทุจริต",
      "เสียหาย",
      "แก้ไขด่วน",
      "เร่งรัด",
      "คำสั่ง",
      "มาตรา",
      "ไม่ผ่าน",
      "ผิดปกติ",
      "ไม่เป็นไปตาม",
      "มีปัญหา",
      "critical",
      "fail",
      "issue",
    ])
  ) {
    return "critical";
  }

  if (
    matchesAny(text, [
      "ข้อสังเกต",
      "ข้อเสนอแนะ",
      "แนะนำ",
      "ควรปรับปรุง",
      "ปรับปรุง",
      "ข้อควรระวัง",
      "observation",
      "warning",
      "note",
    ])
  ) {
    return "observation";
  }

  if (
    matchesAny(text, [
      "ปกติ",
      "เรียบร้อย",
      "ไม่พบ",
      "ไม่มีข้อบกพร่อง",
      "สมบูรณ์",
      "ผ่าน",
      "ดี",
      "เป็นไปตาม",
      "normal",
      "pass",
      "ok",
    ])
  ) {
    return "normal";
  }

  return statusCategory === "completed" ? "normal" : "uninspected";
}

function isTotalOrBlankRow(cells: string[], keyText: string): boolean {
  const nonEmpty = cells.filter((c) => cleanCell(c).length > 0);
  if (nonEmpty.length === 0) return true;
  const normalizedKey = cleanCell(keyText).toLowerCase();
  if (!normalizedKey) return false;
  return (
    normalizedKey === "รวม" ||
    normalizedKey === "รวมทั้งสิ้น" ||
    normalizedKey === "รวมทั้งหมด" ||
    normalizedKey === "ยอดรวม" ||
    normalizedKey.startsWith("รวม ") ||
    normalizedKey === "total" ||
    normalizedKey === "grand total"
  );
}

function aggregateRows(
  normalizedRows: NormalizedInspectionRow[],
  mode: "detail" | "summary"
) {
  const typeMap = new Map<string, InspectionTypeSummary>();

  for (const row of normalizedRows) {
    const key = row.inspectionType;
    const existing = typeMap.get(key) ?? {
      typeName: key,
      target: 0,
      completed: 0,
      inProgress: 0,
      pending: 0,
      remaining: 0,
      completionRate: 0,
      normalCount: 0,
      observationCount: 0,
      criticalCount: 0,
      findingCount: 0,
    };

    existing.target += row.targetCount;
    existing.completed += row.completedCount;
    existing.remaining += row.remainingCount;

    if (mode === "detail") {
      if (row.statusCategory === "in_progress") existing.inProgress += 1;
      if (row.statusCategory === "pending") existing.pending += 1;
    } else if (row.remainingCount > 0) {
      existing.pending += row.remainingCount;
    }

    if (row.findingCategory === "normal") {
      existing.normalCount += mode === "summary" ? row.completedCount : 1;
    } else if (row.findingCategory === "observation") {
      const count = mode === "summary" ? row.completedCount || 1 : 1;
      existing.observationCount += count;
      existing.findingCount += count;
    } else if (row.findingCategory === "critical") {
      const count = mode === "summary" ? row.completedCount || 1 : 1;
      existing.criticalCount += count;
      existing.findingCount += count;
    }

    typeMap.set(key, existing);
  }

  const byType: InspectionTypeSummary[] = Array.from(typeMap.values()).map((item) => ({
    ...item,
    completionRate:
      item.target > 0 ? Math.min(100, Math.round((item.completed / item.target) * 1000) / 10) : 0,
  }));

  const totals = byType.reduce(
    (acc, item) => {
      acc.target += item.target;
      acc.completed += item.completed;
      acc.inProgress += item.inProgress;
      acc.pending += item.pending;
      acc.remaining += item.remaining;
      acc.normalCount += item.normalCount;
      acc.observationCount += item.observationCount;
      acc.criticalCount += item.criticalCount;
      acc.findingCount += item.findingCount;
      return acc;
    },
    {
      target: 0,
      completed: 0,
      inProgress: 0,
      pending: 0,
      remaining: 0,
      completionRate: 0,
      normalCount: 0,
      observationCount: 0,
      criticalCount: 0,
      findingCount: 0,
    }
  );

  totals.completionRate =
    totals.target > 0 ? Math.min(100, Math.round((totals.completed / totals.target) * 1000) / 10) : 0;

  const totalFindingsScope = Math.max(
    1,
    totals.normalCount + totals.observationCount + totals.criticalCount + totals.remaining
  );

  const findingsBreakdown: FindingsSummaryItem[] = [
    {
      key: "normal",
      label: "ปกติ / ไม่พบข้อสังเกต",
      count: totals.normalCount,
      percentage: Math.round((totals.normalCount / totalFindingsScope) * 1000) / 10,
    },
    {
      key: "observation",
      label: "พบข้อสังเกต / แนะนำปรับปรุง",
      count: totals.observationCount,
      percentage: Math.round((totals.observationCount / totalFindingsScope) * 1000) / 10,
    },
    {
      key: "critical",
      label: "พบข้อสังเกตสำคัญ / ไม่เป็นไปตามข้อบังคับ",
      count: totals.criticalCount,
      percentage: Math.round((totals.criticalCount / totalFindingsScope) * 1000) / 10,
    },
    {
      key: "uninspected",
      label: "รอดำเนินการ / เลื่อนกำหนด",
      count: totals.remaining,
      percentage: Math.round((totals.remaining / totalFindingsScope) * 1000) / 10,
    },
  ];

  return { totals, byType, findingsBreakdown };
}

export function buildInspectionAnalytics(
  rows: string[][],
  mapping: ColumnMapping
): InspectionAnalytics {
  const headerRow = (rows[mapping.headerRowIndex] ?? []).map(
    (h, i) => cleanCell(h) || `คอลัมน์ ${i + 1}`
  );

  const dataRows = rows.slice(mapping.headerRowIndex + 1);
  const normalizedRows: NormalizedInspectionRow[] = [];

  for (let idx = 0; idx < dataRows.length; idx++) {
    const raw = dataRows[idx] ?? [];
    const getCol = (colIdx: number) =>
      colIdx >= 0 && colIdx < raw.length ? cleanCell(raw[colIdx]) : "";

    const typeText = getCol(mapping.inspectionType);
    const coopText = getCol(mapping.cooperativeName);
    const primaryLabel = mapping.mode === "summary" ? typeText : coopText || typeText;

    if (isTotalOrBlankRow(raw, primaryLabel)) {
      continue;
    }

    if (
      typeText &&
      headerRow[mapping.inspectionType] &&
      typeText === headerRow[mapping.inspectionType]
    ) {
      continue;
    }

    const statusRaw = formatThaiDateText(getCol(mapping.status));
    const findingRaw = getCol(mapping.finding);
    const notesRaw = formatThaiDateText(getCol(mapping.notes));
    const area = getCol(mapping.area);
    const inspector = getCol(mapping.inspector);
    const inspectDate = formatThaiDateText(getCol(mapping.inspectDate));

    let targetCount = 1;
    let completedCount = 0;
    let remainingCount = 0;

    if (mapping.mode === "summary") {
      targetCount = parseNumeric(getCol(mapping.targetCount));
      completedCount = parseNumeric(getCol(mapping.completedCount));
      const explicitRemaining = parseNumeric(getCol(mapping.remainingCount));
      if (targetCount === 0 && completedCount > 0) {
        targetCount = completedCount + explicitRemaining;
      }
      remainingCount =
        mapping.remainingCount >= 0
          ? explicitRemaining
          : Math.max(0, targetCount - completedCount);

      if (targetCount === 0 && completedCount === 0 && remainingCount === 0) {
        continue;
      }

      const statusCategory = classifyOperationStatus(
        statusRaw,
        findingRaw,
        targetCount,
        completedCount
      );
      const findingCategory = classifyFinding(findingRaw, notesRaw, statusCategory);

      normalizedRows.push({
        id: `row-${idx + mapping.headerRowIndex + 2}`,
        rowNumber: idx + mapping.headerRowIndex + 2,
        inspectionType: typeText || "ไม่ระบุประเภทการตรวจ",
        cooperativeName: coopText || typeText || `รายการที่ ${idx + 1}`,
        area: area || "-",
        statusRaw:
          statusRaw ||
          (completedCount >= targetCount ? "ดำเนินการแล้ว" : "อยู่ระหว่างดำเนินการ"),
        statusCategory,
        findingRaw: findingRaw || "-",
        findingCategory,
        targetCount,
        completedCount,
        remainingCount,
        inspector: inspector || "-",
        inspectDate: inspectDate || "-",
        notes: notesRaw,
      });
    } else {
      const statusCategory = classifyOperationStatus(statusRaw, findingRaw);
      const findingCategory = classifyFinding(findingRaw, notesRaw, statusCategory);
      completedCount = statusCategory === "completed" ? 1 : 0;
      remainingCount = statusCategory === "completed" ? 0 : 1;

      normalizedRows.push({
        id: `row-${idx + mapping.headerRowIndex + 2}`,
        rowNumber: idx + mapping.headerRowIndex + 2,
        inspectionType: typeText || "ตรวจการทั่วไป (ไม่ระบุประเภท)",
        cooperativeName: coopText || `สหกรณ์ลำดับที่ ${normalizedRows.length + 1}`,
        area: area || "-",
        statusRaw:
          statusRaw ||
          (statusCategory === "completed"
            ? "ดำเนินการแล้ว"
            : statusCategory === "in_progress"
              ? "อยู่ระหว่างดำเนินการ"
              : "รอดำเนินการ"),
        statusCategory,
        findingRaw:
          findingRaw ||
          (findingCategory === "normal"
            ? "ปกติ / เรียบร้อย"
            : findingCategory === "uninspected"
              ? "รอผลการตรวจ"
              : "-"),
        findingCategory,
        targetCount: 1,
        completedCount,
        remainingCount,
        inspector: inspector || "-",
        inspectDate: inspectDate || "-",
        notes: notesRaw,
      });
    }
  }

  const summary = aggregateRows(normalizedRows, mapping.mode);

  return {
    mode: mapping.mode,
    headers: headerRow,
    mapping,
    rows: normalizedRows,
    ...summary,
    monthlySchedule: [],
    teamRoster: [],
  };
}
