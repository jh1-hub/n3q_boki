import {
  createDynamicInstanceId,
  DYNAMIC_JOURNAL_TEMPLATES,
} from '../data/dynamicJournalTemplates';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { Q2_FULL_SETS, Q3_FULL_SETS, resolveTableUnit } from '../data/tableUnits';
import type {
  AttemptRecord,
  Difficulty,
  MockExamRecord,
  MockExamSet,
  ReviewItem,
  SectionType,
  TableBlank,
  TableUnit,
} from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeSectionAccuracy(
  attempts: AttemptRecord[],
  section: SectionType,
  limit = 10
): { rate: number | null; count: number; totalCount: number; totalRate: number | null } {
  const filtered = attempts.filter((a) => a.section === section);
  if (filtered.length === 0) {
    return { rate: null, count: 0, totalCount: 0, totalRate: null };
  }
  const recent = filtered.slice(-limit);
  const recentCorrect = recent.filter((a) => a.isCorrect).length;
  const totalCorrect = filtered.filter((a) => a.isCorrect).length;
  return {
    rate: Math.round((recentCorrect / recent.length) * 100),
    count: recent.length,
    totalCount: filtered.length,
    totalRate: Math.round((totalCorrect / filtered.length) * 100),
  };
}

/**
 * Determine recommended difficulty ratio from recent 10 attempts per section.
 * Always starts at standard when insufficient history.
 */
export function getRecommendedDifficultyWeights(
  attempts: AttemptRecord[],
  section: SectionType
): Record<Difficulty, number> {
  const { rate, count } = computeSectionAccuracy(attempts, section, 10);
  if (count < 3 || rate === null) {
    return { basic: 0.25, standard: 0.6, advanced: 0.15 };
  }
  if (rate < 50) {
    return { basic: 0.65, standard: 0.3, advanced: 0.05 };
  }
  if (rate < 80) {
    return { basic: 0.2, standard: 0.6, advanced: 0.2 };
  }
  return { basic: 0.1, standard: 0.45, advanced: 0.45 };
}

export function getDifficultyLabel(d: Difficulty): string {
  if (d === 'basic') return '基礎';
  if (d === 'standard') return '標準';
  return '応用';
}

export function getSectionLabel(s: SectionType): string {
  if (s === 'q1') return '第1問 仕訳';
  if (s === 'q2') return '第2問 帳簿';
  return '第3問 決算';
}

function weightedPick<T extends { id: string; difficulty: Difficulty }>(
  pool: T[],
  count: number,
  weights: Record<Difficulty, number>,
  priorityIds: Set<string>
): T[] {
  const picked: T[] = [];
  const used = new Set<string>();

  // First pull due review items from this pool (if any)
  const prioritized = pool.filter((item) => priorityIds.has(item.id));
  for (const item of prioritized.slice(0, Math.max(1, Math.floor(count / 2)))) {
    picked.push(item);
    used.add(item.id);
  }

  while (picked.length < count) {
    const remaining = pool.filter((item) => !used.has(item.id));
    if (remaining.length === 0) break;

    const r = Math.random();
    let target: Difficulty = 'standard';
    if (r < weights.basic) target = 'basic';
    else if (r < weights.basic + weights.standard) target = 'standard';
    else target = 'advanced';

    const byDiff = remaining.filter((item) => item.difficulty === target);
    const candidates = byDiff.length > 0 ? byDiff : remaining;
    const choice = candidates[Math.floor(Math.random() * candidates.length)];
    picked.push(choice);
    used.add(choice.id);
  }

  return picked;
}

export function getLocalDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeLearningStreak(
  attempts: AttemptRecord[],
  now = Date.now()
): { streakDays: number; todayDailyCount: number; dailyClearedToday: boolean } {
  const activeDates = new Set<string>();
  let todayDailyCount = 0;
  const todayKey = getLocalDateKey(now);

  for (const a of attempts) {
    const dk = getLocalDateKey(a.timestamp);
    activeDates.add(dk);
    if (a.mode === 'today' && dk === todayKey) {
      todayDailyCount += 1;
    }
  }

  let streakDays = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);

  // If today has no attempts yet, keep streak alive from yesterday
  if (!activeDates.has(getLocalDateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (activeDates.has(getLocalDateKey(cursor.getTime()))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    streakDays,
    todayDailyCount,
    dailyClearedToday: todayDailyCount >= 5,
  };
}

export interface OfficialExamDate {
  session: string;
  dateStr: string; // YYYY-MM-DD
}

export const OFFICIAL_PAPER_EXAM_DATES: OfficialExamDate[] = [
  { session: '第175回', dateStr: '2027-02-28' },
  { session: '第176回', dateStr: '2027-06-13' },
  { session: '第177回', dateStr: '2027-11-21' },
  { session: '第178回', dateStr: '2028-02-27' },
];

export interface ExamCountdown {
  label: string;
  session: string | null;
  dateStr: string;
  shortDate: string;
  daysRemaining: number;
  isCustom: boolean;
}

function parseLocalDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function getNextExamCountdown(
  customDate?: string | null,
  now = Date.now()
): ExamCountdown {
  const nowDate = new Date(now);
  const todayLocal = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const diffDays = (target: Date) =>
    Math.round((target.getTime() - todayLocal.getTime()) / DAY_MS);

  if (customDate) {
    const parsed = parseLocalDate(customDate);
    if (parsed) {
      return {
        label: '受験予定日',
        session: null,
        dateStr: customDate,
        shortDate: `${parsed.getMonth() + 1}/${parsed.getDate()}`,
        daysRemaining: diffDays(parsed),
        isCustom: true,
      };
    }
  }

  for (const entry of OFFICIAL_PAPER_EXAM_DATES) {
    const parsed = parseLocalDate(entry.dateStr);
    if (!parsed) continue;
    const days = diffDays(parsed);
    if (days >= 0) {
      return {
        label: entry.session,
        session: entry.session,
        dateStr: entry.dateStr,
        shortDate: `${parsed.getMonth() + 1}/${parsed.getDate()}`,
        daysRemaining: days,
        isCustom: false,
      };
    }
  }

  const fallback = OFFICIAL_PAPER_EXAM_DATES[OFFICIAL_PAPER_EXAM_DATES.length - 1];
  const parsedFallback = parseLocalDate(fallback.dateStr)!;
  return {
    label: fallback.session,
    session: fallback.session,
    dateStr: fallback.dateStr,
    shortDate: `${parsedFallback.getMonth() + 1}/${parsedFallback.getDate()}`,
    daysRemaining: diffDays(parsedFallback),
    isCustom: false,
  };
}

export interface WeeklyDayBar {
  label: string;
  dateKey: string;
  count: number;
  hasExam: boolean;
  isToday: boolean;
}

export interface WeeklySummary {
  weekQ1Count: number;
  weekTotalCount: number;
  weekAccuracy: number | null;
  weekDurationSec: number;
  weekExamCount: number;
  dailyBars: WeeklyDayBar[];
}

const WEEKDAY_LABELS = ['月', '火', '水', '木', '金', '土', '日'];

export function computeWeeklySummary(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[],
  now = Date.now()
): WeeklySummary {
  const nowDate = new Date(now);
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const todayKey = getLocalDateKey(todayStart.getTime());
  const dow = todayStart.getDay(); // 0=Sun, 1=Mon, ...
  const offsetFromMon = dow === 0 ? 6 : dow - 1;

  const mondayStart = new Date(todayStart);
  mondayStart.setDate(todayStart.getDate() - offsetFromMon);

  const dayMap = new Map<string, WeeklyDayBar>();
  const dailyBars: WeeklyDayBar[] = WEEKDAY_LABELS.map((label, idx) => {
    const d = new Date(mondayStart);
    d.setDate(mondayStart.getDate() + idx);
    const dateKey = getLocalDateKey(d.getTime());
    const bar: WeeklyDayBar = {
      label,
      dateKey,
      count: 0,
      hasExam: false,
      isToday: dateKey === todayKey,
    };
    dayMap.set(dateKey, bar);
    return bar;
  });

  let weekQ1Count = 0;
  let weekTotalCount = 0;
  let weekCorrectCount = 0;
  let weekDurationSec = 0;
  let weekExamCount = 0;

  for (const a of attempts) {
    const dk = getLocalDateKey(a.timestamp);
    const bar = dayMap.get(dk);
    if (!bar) continue;
    bar.count += 1;
    weekTotalCount += 1;
    if (a.isCorrect) weekCorrectCount += 1;
    if (a.section === 'q1') weekQ1Count += 1;
    if (a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0) {
      weekDurationSec += Math.min(600, Math.round(a.durationSec));
    }
  }

  for (const ex of mockExams) {
    const dk = getLocalDateKey(ex.completedAt);
    const bar = dayMap.get(dk);
    if (!bar) continue;
    bar.hasExam = true;
    weekExamCount += 1;
    if (typeof ex.durationSec === 'number' && ex.durationSec > 0) {
      weekDurationSec += Math.round(ex.durationSec);
    }
  }

  return {
    weekQ1Count,
    weekTotalCount,
    weekAccuracy:
      weekTotalCount > 0 ? Math.round((weekCorrectCount / weekTotalCount) * 100) : null,
    weekDurationSec,
    weekExamCount,
    dailyBars,
  };
}

export function formatStudyDuration(sec: number): string {
  if (sec <= 0) return '0分';
  if (sec < 60) return '1分未満';
  const totalMin = Math.floor(sec / 60);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours === 0) return `${mins}分`;
  if (mins === 0) return `${hours}時間`;
  return `${hours}時間${mins}分`;
}

export interface OverallStudyStats {
  totalCount: number;
  totalCorrect: number;
  totalWrong: number;
  overallAccuracy: number | null;
  totalDurationSec: number;
  trackedDurationAttempts: number;
  studyDays: number;
  q1Count: number;
  q2Count: number;
  q3Count: number;
  q1DurationSec: number;
  q2DurationSec: number;
  q3DurationSec: number;
  examDurationSec: number;
  todayCount: number;
  todayCorrect: number;
  todayDurationSec: number;
}

export function computeOverallStudyStats(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[],
  now = Date.now()
): OverallStudyStats {
  const todayKey = getLocalDateKey(now);
  const activeDays = new Set<string>();
  let totalCount = 0;
  let totalCorrect = 0;
  let totalDurationSec = 0;
  let trackedDurationAttempts = 0;
  let q1Count = 0;
  let q2Count = 0;
  let q3Count = 0;
  let q1DurationSec = 0;
  let q2DurationSec = 0;
  let q3DurationSec = 0;
  let examDurationSec = 0;
  let todayCount = 0;
  let todayCorrect = 0;
  let todayDurationSec = 0;

  for (const a of attempts) {
    const dk = getLocalDateKey(a.timestamp);
    activeDays.add(dk);
    totalCount += 1;
    if (a.isCorrect) totalCorrect += 1;
    const dur =
      a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0
        ? Math.min(600, Math.round(a.durationSec))
        : 0;
    if (dur > 0) trackedDurationAttempts += 1;
    totalDurationSec += dur;

    if (a.section === 'q1') {
      q1Count += 1;
      q1DurationSec += dur;
    } else if (a.section === 'q2') {
      q2Count += 1;
      q2DurationSec += dur;
    } else {
      q3Count += 1;
      q3DurationSec += dur;
    }

    if (dk === todayKey) {
      todayCount += 1;
      if (a.isCorrect) todayCorrect += 1;
      todayDurationSec += dur;
    }
  }

  for (const ex of mockExams) {
    const dk = getLocalDateKey(ex.completedAt);
    activeDays.add(dk);
    const dur =
      typeof ex.durationSec === 'number' && ex.durationSec > 0
        ? Math.round(ex.durationSec)
        : 0;
    examDurationSec += dur;
    totalDurationSec += dur;
    if (dk === todayKey) todayDurationSec += dur;
  }

  return {
    totalCount,
    totalCorrect,
    totalWrong: totalCount - totalCorrect,
    overallAccuracy: totalCount > 0 ? Math.round((totalCorrect / totalCount) * 100) : null,
    totalDurationSec,
    trackedDurationAttempts,
    studyDays: activeDays.size,
    q1Count,
    q2Count,
    q3Count,
    q1DurationSec,
    q2DurationSec,
    q3DurationSec,
    examDurationSec,
    todayCount,
    todayCorrect,
    todayDurationSec,
  };
}

export interface ActivityBucketPoint {
  key: string;
  label: string;
  fullLabel: string;
  totalCount: number;
  q1Count: number;
  q2Count: number;
  q3Count: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number | null;
  durationSec: number;
  examCount: number;
  isCurrent: boolean;
}

const JS_WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function computeDailyActivitySeries(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[],
  days: number,
  now = Date.now()
): ActivityBucketPoint[] {
  const nowDate = new Date(now);
  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const todayKey = getLocalDateKey(todayStart.getTime());

  const map = new Map<string, ActivityBucketPoint>();
  const series: ActivityBucketPoint[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - offset);
    const dk = getLocalDateKey(d.getTime());
    const wd = JS_WEEKDAYS[d.getDay()];
    const pt: ActivityBucketPoint = {
      key: dk,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      fullLabel: `${d.getMonth() + 1}/${d.getDate()}（${wd}）`,
      totalCount: 0,
      q1Count: 0,
      q2Count: 0,
      q3Count: 0,
      correctCount: 0,
      wrongCount: 0,
      accuracy: null,
      durationSec: 0,
      examCount: 0,
      isCurrent: dk === todayKey,
    };
    map.set(dk, pt);
    series.push(pt);
  }

  for (const a of attempts) {
    const pt = map.get(getLocalDateKey(a.timestamp));
    if (!pt) continue;
    pt.totalCount += 1;
    if (a.isCorrect) pt.correctCount += 1;
    else pt.wrongCount += 1;
    if (a.section === 'q1') pt.q1Count += 1;
    else if (a.section === 'q2') pt.q2Count += 1;
    else pt.q3Count += 1;
    if (a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0) {
      pt.durationSec += Math.min(600, Math.round(a.durationSec));
    }
  }

  for (const ex of mockExams) {
    const pt = map.get(getLocalDateKey(ex.completedAt));
    if (!pt) continue;
    pt.examCount += 1;
    if (typeof ex.durationSec === 'number' && ex.durationSec > 0) {
      pt.durationSec += Math.round(ex.durationSec);
    }
  }

  for (const pt of series) {
    pt.accuracy = pt.totalCount > 0 ? Math.round((pt.correctCount / pt.totalCount) * 100) : null;
  }
  return series;
}

function getMondayStart(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = start.getDay();
  const offsetFromMon = dow === 0 ? 6 : dow - 1;
  start.setDate(start.getDate() - offsetFromMon);
  return start;
}

export function computeWeeklyActivitySeries(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[],
  weeks = 8,
  now = Date.now()
): ActivityBucketPoint[] {
  const currentMon = getMondayStart(new Date(now));
  const currentMonKey = getLocalDateKey(currentMon.getTime());

  const map = new Map<string, ActivityBucketPoint>();
  const series: ActivityBucketPoint[] = [];

  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const mon = new Date(currentMon);
    mon.setDate(currentMon.getDate() - offset * 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    const wk = getLocalDateKey(mon.getTime());
    const pt: ActivityBucketPoint = {
      key: wk,
      label: `${mon.getMonth() + 1}/${mon.getDate()}`,
      fullLabel: `${mon.getMonth() + 1}/${mon.getDate()}〜${sun.getMonth() + 1}/${sun.getDate()}`,
      totalCount: 0,
      q1Count: 0,
      q2Count: 0,
      q3Count: 0,
      correctCount: 0,
      wrongCount: 0,
      accuracy: null,
      durationSec: 0,
      examCount: 0,
      isCurrent: wk === currentMonKey,
    };
    map.set(wk, pt);
    series.push(pt);
  }

  for (const a of attempts) {
    const monKey = getLocalDateKey(getMondayStart(new Date(a.timestamp)).getTime());
    const pt = map.get(monKey);
    if (!pt) continue;
    pt.totalCount += 1;
    if (a.isCorrect) pt.correctCount += 1;
    else pt.wrongCount += 1;
    if (a.section === 'q1') pt.q1Count += 1;
    else if (a.section === 'q2') pt.q2Count += 1;
    else pt.q3Count += 1;
    if (a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0) {
      pt.durationSec += Math.min(600, Math.round(a.durationSec));
    }
  }

  for (const ex of mockExams) {
    const monKey = getLocalDateKey(getMondayStart(new Date(ex.completedAt)).getTime());
    const pt = map.get(monKey);
    if (!pt) continue;
    pt.examCount += 1;
    if (typeof ex.durationSec === 'number' && ex.durationSec > 0) {
      pt.durationSec += Math.round(ex.durationSec);
    }
  }

  for (const pt of series) {
    pt.accuracy = pt.totalCount > 0 ? Math.round((pt.correctCount / pt.totalCount) * 100) : null;
  }
  return series;
}

export function computeMonthlyActivitySeries(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[],
  months = 6,
  now = Date.now()
): ActivityBucketPoint[] {
  const nowDate = new Date(now);
  const currentMonthKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
  const map = new Map<string, ActivityBucketPoint>();
  const series: ActivityBucketPoint[] = [];

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - offset, 1);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const pt: ActivityBucketPoint = {
      key: mk,
      label: `${d.getMonth() + 1}月`,
      fullLabel: `${d.getFullYear()}年${d.getMonth() + 1}月`,
      totalCount: 0,
      q1Count: 0,
      q2Count: 0,
      q3Count: 0,
      correctCount: 0,
      wrongCount: 0,
      accuracy: null,
      durationSec: 0,
      examCount: 0,
      isCurrent: mk === currentMonthKey,
    };
    map.set(mk, pt);
    series.push(pt);
  }

  for (const a of attempts) {
    const d = new Date(a.timestamp);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const pt = map.get(mk);
    if (!pt) continue;
    pt.totalCount += 1;
    if (a.isCorrect) pt.correctCount += 1;
    else pt.wrongCount += 1;
    if (a.section === 'q1') pt.q1Count += 1;
    else if (a.section === 'q2') pt.q2Count += 1;
    else pt.q3Count += 1;
    if (a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0) {
      pt.durationSec += Math.min(600, Math.round(a.durationSec));
    }
  }

  for (const ex of mockExams) {
    const d = new Date(ex.completedAt);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const pt = map.get(mk);
    if (!pt) continue;
    pt.examCount += 1;
    if (typeof ex.durationSec === 'number' && ex.durationSec > 0) {
      pt.durationSec += Math.round(ex.durationSec);
    }
  }

  for (const pt of series) {
    pt.accuracy = pt.totalCount > 0 ? Math.round((pt.correctCount / pt.totalCount) * 100) : null;
  }
  return series;
}

export interface HistoryDayLog {
  dateKey: string;
  monthKey: string;
  displayDate: string;
  weekdayLabel: string;
  totalCount: number;
  q1Count: number;
  q2Count: number;
  q3Count: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number | null;
  durationSec: number;
  exams: MockExamRecord[];
  topics: { topic: string; count: number; correct: number }[];
}

export function computeHistoryDayLogs(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[]
): { days: HistoryDayLog[]; months: { key: string; label: string }[] } {
  interface MutableDay {
    dateKey: string;
    monthKey: string;
    displayDate: string;
    weekdayLabel: string;
    totalCount: number;
    q1Count: number;
    q2Count: number;
    q3Count: number;
    correctCount: number;
    wrongCount: number;
    durationSec: number;
    exams: MockExamRecord[];
    topicMap: Map<string, { count: number; correct: number }>;
  }

  const dayMap = new Map<string, MutableDay>();
  const ensureDay = (ts: number): MutableDay => {
    const d = new Date(ts);
    const dateKey = getLocalDateKey(ts);
    let entry = dayMap.get(dateKey);
    if (!entry) {
      entry = {
        dateKey,
        monthKey: dateKey.slice(0, 7),
        displayDate: `${d.getMonth() + 1}/${d.getDate()}`,
        weekdayLabel: JS_WEEKDAYS[d.getDay()],
        totalCount: 0,
        q1Count: 0,
        q2Count: 0,
        q3Count: 0,
        correctCount: 0,
        wrongCount: 0,
        durationSec: 0,
        exams: [],
        topicMap: new Map(),
      };
      dayMap.set(dateKey, entry);
    }
    return entry;
  };

  for (const a of attempts) {
    const day = ensureDay(a.timestamp);
    day.totalCount += 1;
    if (a.isCorrect) day.correctCount += 1;
    else day.wrongCount += 1;
    if (a.section === 'q1') day.q1Count += 1;
    else if (a.section === 'q2') day.q2Count += 1;
    else day.q3Count += 1;
    if (a.mode !== 'exam' && typeof a.durationSec === 'number' && a.durationSec > 0) {
      day.durationSec += Math.min(600, Math.round(a.durationSec));
    }
    const tp = day.topicMap.get(a.topic) ?? { count: 0, correct: 0 };
    tp.count += 1;
    if (a.isCorrect) tp.correct += 1;
    day.topicMap.set(a.topic, tp);
  }

  for (const ex of mockExams) {
    const day = ensureDay(ex.completedAt);
    day.exams.push(ex);
    if (typeof ex.durationSec === 'number' && ex.durationSec > 0) {
      day.durationSec += Math.round(ex.durationSec);
    }
  }

  const monthSet = new Set<string>();
  const days: HistoryDayLog[] = Array.from(dayMap.values())
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .map((d) => {
      monthSet.add(d.monthKey);
      const topics = Array.from(d.topicMap.entries())
        .map(([topic, s]) => ({ topic, count: s.count, correct: s.correct }))
        .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
      return {
        dateKey: d.dateKey,
        monthKey: d.monthKey,
        displayDate: d.displayDate,
        weekdayLabel: d.weekdayLabel,
        totalCount: d.totalCount,
        q1Count: d.q1Count,
        q2Count: d.q2Count,
        q3Count: d.q3Count,
        correctCount: d.correctCount,
        wrongCount: d.wrongCount,
        accuracy: d.totalCount > 0 ? Math.round((d.correctCount / d.totalCount) * 100) : null,
        durationSec: d.durationSec,
        exams: d.exams.sort((a, b) => b.completedAt - a.completedAt),
        topics,
      };
    });

  const months = Array.from(monthSet)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const [y, m] = key.split('-');
      return { key, label: `${y}年${Number(m)}月` };
    });

  return { days, months };
}

export interface WeakTopicSummary {
  topic: string;
  total: number;
  correct: number;
  wrong: number;
  rate: number;
}

export function computeWeakestQ1Topic(
  attempts: AttemptRecord[],
  minAttempts = 2
): WeakTopicSummary | null {
  const stats = new Map<string, { total: number; correct: number }>();
  for (const a of attempts) {
    if (a.section !== 'q1') continue;
    const prev = stats.get(a.topic) ?? { total: 0, correct: 0 };
    prev.total += 1;
    if (a.isCorrect) prev.correct += 1;
    stats.set(a.topic, prev);
  }

  const candidates: WeakTopicSummary[] = [];
  for (const [topic, s] of stats.entries()) {
    if (s.total < minAttempts) continue;
    const wrong = s.total - s.correct;
    if (wrong <= 0) continue;
    candidates.push({
      topic,
      total: s.total,
      correct: s.correct,
      wrong,
      rate: Math.round((s.correct / s.total) * 100),
    });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.rate - b.rate || b.wrong - a.wrong || b.total - a.total);
  return candidates[0];
}

/**
 * 苦手トップ分野3題（履歴が足りない場合は未出題の仕訳3題を自動選出）
 */
export function buildTargetedFiveQueue(
  attempts: AttemptRecord[],
  reviewQueue: ReviewItem[],
  excludeIds?: Set<string>
): {
  kind: 'weak' | 'unattempted';
  title: string;
  topic: string | null;
  rate: number | null;
  queue: { section: 'q1'; id: string }[];
} {
  const weak = computeWeakestQ1Topic(attempts);
  const now = Date.now();
  const dueIds = new Set(
    reviewQueue
      .filter((r) => r.section === 'q1' && r.nextReviewAt <= now)
      .map((r) => r.questionId)
  );
  const lastAttemptAt = new Map<string, number>();
  const lastCorrectMap = new Map<string, boolean>();
  for (const a of attempts) {
    if (a.section !== 'q1') continue;
    const prevTs = lastAttemptAt.get(a.questionId) ?? -1;
    if (a.timestamp >= prevTs) {
      lastAttemptAt.set(a.questionId, a.timestamp);
      lastCorrectMap.set(a.questionId, a.isCorrect);
    }
  }

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  if (weak) {
    const inTopicAll = JOURNAL_QUESTIONS.filter((q) => q.topic === weak.topic);
    const inTopic =
      excludeIds && excludeIds.size > 0
        ? inTopicAll.filter((q) => !excludeIds.has(q.id))
        : inTopicAll;
    const pool = inTopic.length >= 3 ? inTopic : inTopicAll;

    // Prioritize: due/last-wrong -> unattempted -> least-recently-attempted
    const wrongOrDue = shuffle(
      pool.filter((q) => dueIds.has(q.id) || lastCorrectMap.get(q.id) === false)
    );
    const unattempted = shuffle(pool.filter((q) => !lastAttemptAt.has(q.id)));
    const olderAttempted = pool
      .filter(
        (q) =>
          lastAttemptAt.has(q.id) &&
          !dueIds.has(q.id) &&
          lastCorrectMap.get(q.id) !== false
      )
      .sort((a, b) => (lastAttemptAt.get(a.id) ?? 0) - (lastAttemptAt.get(b.id) ?? 0));

    const picked: typeof pool = [];
    const seen = new Set<string>();
    for (const q of [...wrongOrDue, ...unattempted, ...olderAttempted]) {
      if (picked.length >= 3) break;
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      picked.push(q);
    }

    return {
      kind: 'weak',
      title: `苦手克服：${weak.topic} 3題`,
      topic: weak.topic,
      rate: weak.rate,
      queue: picked.map((q) => ({ section: 'q1' as const, id: q.id })),
    };
  }

  // Fallback: unattempted static Q1 questions first
  const eligible =
    excludeIds && excludeIds.size > 0
      ? JOURNAL_QUESTIONS.filter((q) => !excludeIds.has(q.id))
      : JOURNAL_QUESTIONS;
  const basePool = eligible.length >= 3 ? eligible : JOURNAL_QUESTIONS;
  const unattempted = shuffle(basePool.filter((q) => !lastAttemptAt.has(q.id)));
  const olderAttempted = basePool
    .filter((q) => lastAttemptAt.has(q.id))
    .sort((a, b) => (lastAttemptAt.get(a.id) ?? 0) - (lastAttemptAt.get(b.id) ?? 0));
  const picked = [...unattempted, ...olderAttempted].slice(0, 3);

  return {
    kind: 'unattempted',
    title: '未出題の仕訳3題',
    topic: null,
    rate: null,
    queue: picked.map((q) => ({ section: 'q1' as const, id: q.id })),
  };
}

/**
 * 当座借越の記帳方針の定型文を除去したうえで決算整理判定を行う。
 * （期中の一勘定制問題に含まれる「決算日に〜振り替えることとする」で誤除外しないため）
 */
function stripOverdraftPolicyClause(prompt: string): string {
  return prompt.replace(
    /(?:なお、)?記帳は、?期中は[^。]*決算日に[^。]*振り替えることとする。?/g,
    ''
  );
}

/**
 * 「今日の仕訳5題」に出題してよい問題か（日商簿記3級 大問1の仕訳のみ）。
 * 大問3で問われる決算整理仕訳・決算振替仕訳は除外し、期中取引・訂正仕訳・
 * 配当/増資・期首の再振替仕訳など大問1で出題される仕訳に限定する。
 */
export function isDailyQ1Eligible(q: {
  topic: string;
  patternTag?: string;
  prompt: string;
}): boolean {
  if (q.topic === '決算整理') return false;
  const cleanedPrompt = stripOverdraftPolicyClause(q.prompt);
  const text = `${cleanedPrompt} ${q.patternTag ?? ''}`;

  // 翌期首の再振替仕訳は大問1で出題される期首取引のため残す
  if (/再振替/.test(text)) return true;

  // 決算整理・決算振替・期末評価・当期純損益振替は除外
  if (
    /決算整理|決算にあたり|決算日|決算時|決算につき|決算において|決算振替|期末にあたり|期末商品|期首商品|期末実地棚卸|期末残高に対して|し・くり|くり・し|当期純利益|当期純損失|損益勘定/.test(
      text
    )
  ) {
    return false;
  }

  // 貸倒引当金の設定・戻入（決算整理）を除外（期中の貸倒損失・償却債権取立益は残す）
  if (
    q.topic === '貸倒引当金' &&
    /差額補充|洗替|引当金を設定|引当金を計上|戻入|貸倒引当金繰入/.test(text)
  ) {
    return false;
  }

  // 経過勘定の見越・繰延（決算整理）を除外（再振替は上で許可済み）
  if (q.topic === '経過勘定・再振替') return false;

  // 期末の減価償却費計上（決算整理）を除外（期中の固定資産売却・処分等は残す）
  if (
    q.topic === '固定資産' &&
    /減価償却/.test(text) &&
    !/売却|処分|買い替え|除却|下取り/.test(text)
  ) {
    return false;
  }

  // 仮払消費税・仮受消費税の相殺確定／仮払法人税等との確定相殺（決算整理）を除外
  if (
    /仮払消費税.*仮受消費税|仮受消費税.*仮払消費税|仮払法人税等/.test(
      cleanedPrompt
    ) &&
    !/中間納付.*支払|中間納付.*納付/.test(cleanedPrompt) &&
    /確定|相殺/.test(text)
  ) {
    return false;
  }

  return true;
}

/**
 * 今日の仕訳5題:
 * 日商簿記3級の大問1で出題される仕訳のみ（大問3の決算整理・決算振替仕訳は除外）から5題を自動配合。
 * 復習期限が到来している大問1の仕訳問題を優先しつつ、未出題の静的問題を優先して満遍なく回りやすくする。
 * 直近10題の正答率に応じて難易度を調整する。
 */
export function buildDailyFiveJournalQueue(
  attempts: AttemptRecord[],
  reviewQueue: ReviewItem[],
  excludeIds?: Set<string>
): { section: 'q1'; id: string }[] {
  const now = Date.now();
  const todayKey = getLocalDateKey(now);
  const eligibleStatic = JOURNAL_QUESTIONS.filter(isDailyQ1Eligible);
  const eligibleDynamicTemplates = DYNAMIC_JOURNAL_TEMPLATES.filter((t) =>
    isDailyQ1Eligible(t.generate(() => 0.5, 'check'))
  );

  const dueIds = new Set(
    reviewQueue
      .filter((r) => r.section === 'q1' && r.nextReviewAt <= now)
      .map((r) => r.questionId)
  );
  const answeredTodayIds = new Set(
    attempts
      .filter((a) => a.section === 'q1' && getLocalDateKey(a.timestamp) === todayKey)
      .map((a) => a.questionId)
  );
  const lastAttemptAt = new Map<string, number>();
  const todayDynamicTemplates = new Set<string>();
  for (const a of attempts) {
    if (a.section !== 'q1') continue;
    const prevTs = lastAttemptAt.get(a.questionId) ?? -1;
    if (a.timestamp > prevTs) lastAttemptAt.set(a.questionId, a.timestamp);
    if (a.questionId.includes('~') && getLocalDateKey(a.timestamp) === todayKey) {
      todayDynamicTemplates.add(a.questionId.split('~')[0]);
    }
  }

  // Exclude just-finished session items first so "別の新しく5題" always feels fresh
  const withoutExcluded =
    excludeIds && excludeIds.size > 0
      ? eligibleStatic.filter((q) => !excludeIds.has(q.id))
      : eligibleStatic;
  const basePool = withoutExcluded.length >= 5 ? withoutExcluded : eligibleStatic;

  // Prefer questions not yet solved today (still keep due reviews available)
  const freshPool = basePool.filter(
    (q) => !answeredTodayIds.has(q.id) || dueIds.has(q.id)
  );
  const pool = freshPool.length >= 5 ? freshPool : basePool;

  // Pick 2 fresh Q1-only dynamic random-number calculation questions
  const excludedTemplateIds = new Set(
    Array.from(excludeIds ?? []).map((id) => id.split('~')[0])
  );
  const unseenTodayTemplates = eligibleDynamicTemplates.filter(
    (t) => !excludedTemplateIds.has(t.id) && !todayDynamicTemplates.has(t.id)
  );
  const candidateTemplates = eligibleDynamicTemplates.filter(
    (t) => !excludedTemplateIds.has(t.id)
  );
  const tplPool =
    unseenTodayTemplates.length >= 2
      ? unseenTodayTemplates
      : candidateTemplates.length >= 2
      ? candidateTemplates
      : eligibleDynamicTemplates;
  const shuffledTpls = [...tplPool].sort(() => Math.random() - 0.5);
  const dynamicPicked = shuffledTpls.slice(0, 2).map((t) => ({
    section: 'q1' as const,
    id: createDynamicInstanceId(t.id),
  }));

  // Pick remaining 3 from static Q1 pool:
  // 1) Up to 1 due review item (so daily practice balances review + fresh discovery)
  // 2) Unattempted static items first (using difficulty weighting)
  // 3) Least-recently-attempted items as fallback once pool is exhausted
  const staticCount = 5 - dynamicPicked.length;
  const weights = getRecommendedDifficultyWeights(attempts, 'q1');
  const dueInPool = pool.filter((q) => dueIds.has(q.id));
  const pickedStatic: typeof pool = [];
  const usedIds = new Set<string>();

  if (dueInPool.length > 0) {
    const duePicked = dueInPool[Math.floor(Math.random() * dueInPool.length)];
    pickedStatic.push(duePicked);
    usedIds.add(duePicked.id);
  }

  const remainingNeeded = staticCount - pickedStatic.length;
  if (remainingNeeded > 0) {
    const unattemptedPool = pool.filter(
      (q) => !usedIds.has(q.id) && !lastAttemptAt.has(q.id)
    );
    if (unattemptedPool.length >= remainingNeeded) {
      pickedStatic.push(...weightedPick(unattemptedPool, remainingNeeded, weights, new Set()));
    } else {
      pickedStatic.push(...unattemptedPool);
      for (const q of unattemptedPool) usedIds.add(q.id);
      const stillNeeded = staticCount - pickedStatic.length;
      if (stillNeeded > 0) {
        const olderPool = pool
          .filter((q) => !usedIds.has(q.id))
          .sort((a, b) => (lastAttemptAt.get(a.id) ?? 0) - (lastAttemptAt.get(b.id) ?? 0))
          .slice(0, Math.max(stillNeeded * 3, 12));
        pickedStatic.push(...weightedPick(olderPool, stillNeeded, weights, new Set()));
      }
    }
  }

  // Interleave gently so random calculation problems don't cluster at the very end
  const staticItems = pickedStatic.map((q) => ({ section: 'q1' as const, id: q.id }));
  const combined = [...staticItems, ...dynamicPicked];
  for (let i = combined.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return combined;
}

/**
 * サクッと一題:
 * 今日の仕訳5題と同一の大問1限定プール・難易度調整・動的数値問題ミックスから1問だけ出題する。
 */
export function buildQuickOneJournalQueue(
  attempts: AttemptRecord[],
  reviewQueue: ReviewItem[],
  excludeIds?: Set<string>
): { section: 'q1'; id: string }[] {
  return buildDailyFiveJournalQueue(attempts, reviewQueue, excludeIds).slice(0, 1);
}

/**
 * Spaced repetition schedule: 翌日(1) → 3日後 → 7日後 → 14日後 → 30日後
 */
export function computeNextReviewItem(
  existing: ReviewItem | undefined,
  questionId: string,
  section: SectionType,
  topic: string,
  isCorrect: boolean,
  now = Date.now()
): ReviewItem {
  const ladder = [1, 3, 7, 14, 30];
  if (!isCorrect) {
    return {
      questionId,
      section,
      topic,
      nextReviewAt: now + DAY_MS,
      intervalDays: 1,
      consecutiveCorrect: 0,
      wrongCount: (existing?.wrongCount ?? 0) + 1,
      lastResult: false,
      updatedAt: now,
    };
  }
  const nextStreak = (existing?.consecutiveCorrect ?? 0) + 1;
  const idx = Math.min(nextStreak - 1, ladder.length - 1);
  const intervalDays = ladder[idx];
  return {
    questionId,
    section,
    topic,
    nextReviewAt: now + intervalDays * DAY_MS,
    intervalDays,
    consecutiveCorrect: nextStreak,
    wrongCount: existing?.wrongCount ?? 0,
    lastResult: true,
    updatedAt: now,
  };
}

/**
 * Generate a balanced random mock exam set:
 * Q1: 15 items balanced across difficulty (5 basic, 6 standard, 4 advanced)
 * Q2: 1 verified FULL unit set (never mixing unrelated rows)
 * Q3: 1 verified FULL unit set (never mixing unrelated tables/adjustments)
 */
export function generateRandomMockExam(pastMockExams: MockExamRecord[] = []): MockExamSet {
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const q1Count = new Map<string, number>();
  const q2Count = new Map<string, number>();
  const q3Count = new Map<string, number>();
  for (const r of pastMockExams) {
    for (const id of r.q1Ids) q1Count.set(id, (q1Count.get(id) ?? 0) + 1);
    q2Count.set(r.q2Id, (q2Count.get(r.q2Id) ?? 0) + 1);
    q3Count.set(r.q3Id, (q3Count.get(r.q3Id) ?? 0) + 1);
  }

  const pickLeastUsed = <T extends { id: string }>(
    items: T[],
    counts: Map<string, number>,
    limit: number
  ): T[] =>
    shuffle(items)
      .sort((a, b) => (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0))
      .slice(0, limit);

  const basics = pickLeastUsed(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'basic'), q1Count, 5);
  const standards = pickLeastUsed(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'standard'), q1Count, 6);
  const advanced = pickLeastUsed(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'advanced'), q1Count, 4);

  const q1Ids = [...basics, ...standards, ...advanced].map((q) => q.id);
  const q2Set = pickLeastUsed(Q2_FULL_SETS, q2Count, 1)[0];
  const q3Set = pickLeastUsed(Q3_FULL_SETS, q3Count, 1)[0];

  return {
    id: `mock-rand-${Date.now()}`,
    title: 'ランダム模試（2027年度新配点）',
    description: `仕訳15問（45点）＋${q2Set.title}（25点）＋${q3Set.title}（30点）`,
    difficultyLabel: 'ランダム',
    q1Ids,
    q2Id: q2Set.id,
    q3Id: q3Set.id,
  };
}

export interface TableBlankWeaknessStat {
  topic: string;
  total: number;
  correct: number;
  wrong: number;
  rate: number;
  practiceQueue: { section: 'q2' | 'q3'; id: string }[];
}

export function classifyTableBlankTopic(
  unit: Pick<TableUnit, 'section' | 'topic' | 'title'>,
  blank: Pick<TableBlank, 'label' | 'prompt' | 'answer'>
): string {
  const ansText = typeof blank.answer === 'string' ? blank.answer : '';
  const text = `${blank.label} ${blank.prompt} ${ansText}`;
  const unitCtx = `${unit.topic} ${unit.title}`;

  // 1. 税金・法定福利費 (check before 経過勘定 so 未払法人税等 / 未払消費税 don't collide with 未払)
  if (/法人税|消費税|租税公課|法定福利費/.test(text)) {
    return '税金・法定福利費';
  }
  // 2. 貸倒引当金
  if (/貸倒|償却債権取立益|売掛金（控除後）|売上債権（控除後）|売掛金純額/.test(text)) {
    return '貸倒引当金';
  }
  // 3. 減価償却・固定資産
  if (/減価償却|累計額|帳簿価額|売却損|売却益|建物（控除後）|備品（控除後）|車両/.test(text) || (/固定資産台帳/.test(unitCtx) && !/補助簿/.test(text))) {
    return '減価償却・固定資産';
  }
  // 4. 経過勘定 (前払・未払・前受・未収・繰延・再振替)
  if (/前払|未払|前受|未収|繰延|再振替|受取家賃|支払家賃|支払保険料|受取利息|支払利息|受取手数料/.test(text)) {
    return '経過勘定';
  }
  // 5. 売上原価・棚卸
  if (/売上原価|繰越商品|期末棚卸|仕入|純売上高|払出金額|商品有高帳|先入先出|移動平均/.test(text) || (/商品有高帳|売上帳|仕入帳/.test(unitCtx) && !/補助簿/.test(text))) {
    return '売上原価・棚卸';
  }
  // 6. 利益・純資産
  if (/当期純利益|繰越利益剰余金|資本金|資本準備金|利益準備金|純資産/.test(text)) {
    return '利益・純資産';
  }
  // 7. 現金・預金・貯蔵品・費用科目
  if (/現金過不足|雑損|雑益|当座借越|当座預金|小口現金|補給額|貯蔵品|消耗品|通信費|旅費交通費|発送費|給料/.test(text) || (/小口現金|当座預金/.test(unitCtx) && !/補助簿/.test(text))) {
    return '現金・預金・貯蔵品';
  }
  // 8. 理論・表示区分
  if (/試算表の種類|発見できない誤り|精算表の記入欄|振替先|区分に表示|表示方法|表示科目/.test(text) || /理論/.test(unitCtx)) {
    return '理論・表示区分';
  }
  // 9. 補助簿・伝票・帳簿記入
  if (/補助簿|伝票|次月繰越|次期繰越|相手科目|残高/.test(text) || /補助簿|伝票/.test(unitCtx)) {
    return '補助簿・伝票・帳簿';
  }
  return unit.section === 'q2' ? '補助簿・伝票・帳簿' : 'その他決算整理';
}

export function computeTableBlankWeaknessStats(
  attempts: AttemptRecord[],
  mockExams: MockExamRecord[]
): { stats: TableBlankWeaknessStat[]; totalBlanks: number; totalWrong: number } {
  const seenKeys = new Set<string>();
  const agg = new Map<
    string,
    { total: number; correct: number; wrong: number; wrongUnits: Map<string, { section: 'q2' | 'q3'; id: string; count: number }> }
  >();

  const recordUnit = (
    unitId: string,
    section: 'q2' | 'q3',
    wrongBlankIds: string[],
    dedupeKey: string
  ) => {
    if (seenKeys.has(dedupeKey)) return;
    const unit = resolveTableUnit(unitId);
    if (!unit) return;
    seenKeys.add(dedupeKey);
    const wrongSet = new Set(wrongBlankIds);
    for (const blank of unit.blanks) {
      const topic = classifyTableBlankTopic(unit, blank);
      let entry = agg.get(topic);
      if (!entry) {
        entry = { total: 0, correct: 0, wrong: 0, wrongUnits: new Map() };
        agg.set(topic, entry);
      }
      entry.total += 1;
      if (wrongSet.has(blank.id)) {
        entry.wrong += 1;
        const unitKey = `${section}:${unit.id}`;
        const prevUnit = entry.wrongUnits.get(unitKey);
        entry.wrongUnits.set(unitKey, {
          section,
          id: unit.id,
          count: (prevUnit?.count ?? 0) + 1,
        });
      } else {
        entry.correct += 1;
      }
    }
  };

  for (const ex of mockExams) {
    if (Array.isArray(ex.q2WrongBlankIds)) {
      recordUnit(ex.q2Id, 'q2', ex.q2WrongBlankIds, `${ex.completedAt}:q2:${ex.q2Id}`);
    }
    if (Array.isArray(ex.q3WrongBlankIds)) {
      recordUnit(ex.q3Id, 'q3', ex.q3WrongBlankIds, `${ex.completedAt}:q3:${ex.q3Id}`);
    }
  }

  for (const a of attempts) {
    if (a.section === 'q1' || !Array.isArray(a.wrongBlankIds)) continue;
    recordUnit(a.questionId, a.section, a.wrongBlankIds, `${a.timestamp}:${a.section}:${a.questionId}`);
  }

  let totalBlanks = 0;
  let totalWrong = 0;
  const stats: TableBlankWeaknessStat[] = [];

  for (const [topic, s] of agg.entries()) {
    totalBlanks += s.total;
    totalWrong += s.wrong;
    const practiceQueue = Array.from(s.wrongUnits.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map(({ section, id }) => ({ section, id }));
    stats.push({
      topic,
      total: s.total,
      correct: s.correct,
      wrong: s.wrong,
      rate: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      practiceQueue,
    });
  }

  stats.sort((a, b) => a.rate - b.rate || b.wrong - a.wrong || b.total - a.total);
  return { stats, totalBlanks, totalWrong };
}
