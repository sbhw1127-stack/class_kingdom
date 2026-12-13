export const OKDANG_SCHOOL_INFO = {
  officeCode: 'Q10',
  schoolCode: '8682041',
  schoolName: '영광옥당중학교',
  homepageUrl: 'https://ygokdang.ms.jne.kr',
} as const;

export interface MealDish {
  name: string;
  allergens: string;
}

export interface SchoolMealDay {
  ymd: string; // YYYYMMDD
  dateLabel: string; // M월 D일 (요일)
  weekdayIdx: number; // 0=Sun..6=Sat
  mealName: string; // 중식
  dishes: MealDish[];
  calories: string;
  originSummary: string;
}

export interface SchoolScheduleItem {
  ymd: string; // YYYYMMDD
  dateLabel: string;
  eventName: string;
  eventContent: string;
  gradesLabel: string;
  isHoliday: boolean;
  isSaturdayOff: boolean;
}

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

const mealWeekCache = new Map<string, SchoolMealDay[]>();
const scheduleMonthCache = new Map<string, SchoolScheduleItem[]>();

export function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function formatYmdKorean(ymd: string): { label: string; weekdayIdx: number } {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6));
  const d = Number(ymd.slice(6, 8));
  const dt = new Date(y, m - 1, d);
  const weekdayIdx = dt.getDay();
  return {
    label: `${m}월 ${d}일 (${WEEKDAYS_KO[weekdayIdx]})`,
    weekdayIdx,
  };
}

export function getMondayOfWeek(baseDate: Date): Date {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay();
  // On Saturday or Sunday, jump forward to upcoming Monday so students see next school week
  if (day === 6) {
    d.setDate(d.getDate() + 2);
    return d;
  }
  if (day === 0) {
    d.setDate(d.getDate() + 1);
    return d;
  }
  d.setDate(d.getDate() - (day - 1));
  return d;
}

function parseDishes(rawDishStr: string): MealDish[] {
  return rawDishStr
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.*?)\s*\(([\d.]+)\)\s*$/);
      if (match) {
        return { name: match[1].trim(), allergens: match[2].trim() };
      }
      return { name: line.replace(/\s+/g, ' ').trim(), allergens: '' };
    })
    .filter((d) => d.name.length > 0);
}

interface NeisMealRow {
  MLSV_YMD?: string;
  MMEAL_SC_NM?: string;
  DDISH_NM?: string;
  CAL_INFO?: string;
  ORPLC_INFO?: string;
}

interface NeisScheduleRow {
  AA_YMD?: string;
  EVENT_NM?: string;
  EVENT_CNTNT?: string;
  ONE_GRADE_EVENT_YN?: string;
  TW_GRADE_EVENT_YN?: string;
  THREE_GRADE_EVENT_YN?: string;
  SBTR_DD_SC_NM?: string;
}

export async function fetchOkdangMealsForWeek(monday: Date): Promise<SchoolMealDay[]> {
  const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4);
  const fromYmd = formatYmd(monday);
  const toYmd = formatYmd(friday);
  const cacheKey = `${fromYmd}-${toYmd}`;

  const cached = mealWeekCache.get(cacheKey);
  if (cached) return cached;

  const url =
    `https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json` +
    `&ATPT_OFCDC_SC_CODE=${OKDANG_SCHOOL_INFO.officeCode}` +
    `&SD_SCHUL_CODE=${OKDANG_SCHOOL_INFO.schoolCode}` +
    `&MLSV_FROM_YMD=${fromYmd}&MLSV_TO_YMD=${toYmd}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('나이스 급식 정보를 불러오지 못했어요.');
  }
  const json = (await res.json()) as {
    mealServiceDietInfo?: Array<{ row?: NeisMealRow[] }>;
  };

  const rows: NeisMealRow[] = json.mealServiceDietInfo?.[1]?.row ?? [];
  const meals: SchoolMealDay[] = rows
    .filter((r) => Boolean(r.MLSV_YMD && r.DDISH_NM))
    .map((r) => {
      const ymd = String(r.MLSV_YMD);
      const { label, weekdayIdx } = formatYmdKorean(ymd);
      const originLines = (r.ORPLC_INFO ?? '')
        .split(/<br\s*\/?>/i)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3)
        .join(' · ');
      return {
        ymd,
        dateLabel: label,
        weekdayIdx,
        mealName: r.MMEAL_SC_NM || '중식',
        dishes: parseDishes(r.DDISH_NM || ''),
        calories: r.CAL_INFO || '',
        originSummary: originLines,
      };
    })
    .sort((a, b) => a.ymd.localeCompare(b.ymd));

  mealWeekCache.set(cacheKey, meals);
  return meals;
}

function buildGradesLabel(row: NeisScheduleRow): string {
  const g1 = row.ONE_GRADE_EVENT_YN === 'Y';
  const g2 = row.TW_GRADE_EVENT_YN === 'Y';
  const g3 = row.THREE_GRADE_EVENT_YN === 'Y';
  if (g1 && g2 && g3) return '전학년';
  const list: string[] = [];
  if (g1) list.push('1학년');
  if (g2) list.push('2학년');
  if (g3) list.push('3학년');
  return list.length > 0 ? list.join('·') : '전체';
}

export async function fetchOkdangScheduleForMonth(
  year: number,
  month: number
): Promise<SchoolScheduleItem[]> {
  const mm = String(month).padStart(2, '0');
  const cacheKey = `${year}-${mm}`;
  const cached = scheduleMonthCache.get(cacheKey);
  if (cached) return cached;

  const lastDay = new Date(year, month, 0).getDate();
  // Split into 4 short date windows so public NEIS sample paging (5 rows/call) returns 100% of the month's events
  const windows: Array<[string, string]> = [
    [`${year}${mm}01`, `${year}${mm}07`],
    [`${year}${mm}08`, `${year}${mm}15`],
    [`${year}${mm}16`, `${year}${mm}23`],
    [`${year}${mm}24`, `${year}${mm}${String(lastDay).padStart(2, '0')}`],
  ];

  const batches = await Promise.all(
    windows.map(async ([fromYmd, toYmd]) => {
      const url =
        `https://open.neis.go.kr/hub/SchoolSchedule?Type=json` +
        `&ATPT_OFCDC_SC_CODE=${OKDANG_SCHOOL_INFO.officeCode}` +
        `&SD_SCHUL_CODE=${OKDANG_SCHOOL_INFO.schoolCode}` +
        `&AA_FROM_YMD=${fromYmd}&AA_TO_YMD=${toYmd}`;
      const res = await fetch(url);
      if (!res.ok) return [] as NeisScheduleRow[];
      const json = (await res.json()) as {
        SchoolSchedule?: Array<{ row?: NeisScheduleRow[] }>;
      };
      return json.SchoolSchedule?.[1]?.row ?? [];
    })
  );

  const seen = new Set<string>();
  const items: SchoolScheduleItem[] = [];

  for (const row of batches.flat()) {
    if (!row.AA_YMD || !row.EVENT_NM) continue;
    const dedupKey = `${row.AA_YMD}__${row.EVENT_NM}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const ymd = String(row.AA_YMD);
    const { label } = formatYmdKorean(ymd);
    const eventName = row.EVENT_NM.trim();
    const isSaturdayOff = eventName === '토요휴업일';
    const isHoliday =
      row.SBTR_DD_SC_NM === '공휴일' ||
      row.SBTR_DD_SC_NM === '휴업일' ||
      isSaturdayOff;

    items.push({
      ymd,
      dateLabel: label,
      eventName,
      eventContent: (row.EVENT_CNTNT || '').trim(),
      gradesLabel: buildGradesLabel(row),
      isHoliday,
      isSaturdayOff,
    });
  }

  items.sort((a, b) => a.ymd.localeCompare(b.ymd));
  scheduleMonthCache.set(cacheKey, items);
  return items;
}
