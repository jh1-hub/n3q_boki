import type {
  AttemptRecord,
  Difficulty,
  MockExamRecord,
  ReviewItem,
  SectionType,
} from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;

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
  dateStr: string;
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
  const dow = todayStart.getDay();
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

export interface HistoryTopicQuestionEntry {
  section: SectionType;
  id: string;
  lastIsCorrect: boolean;
  correctCount: number;
  attemptCount: number;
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
  topics: {
    topic: string;
    count: number;
    correct: number;
    questionQueue: { section: SectionType; id: string }[];
    questionEntries: HistoryTopicQuestionEntry[];
  }[];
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
    topicMap: Map<
      string,
      {
        count: number;
        correct: number;
        questionIds: Set<string>;
        questionQueue: { section: SectionType; id: string }[];
        entryMap: Map<string, HistoryTopicQuestionEntry & { lastTs: number }>;
      }
    >;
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
    const tp = day.topicMap.get(a.topic) ?? {
      count: 0,
      correct: 0,
      questionIds: new Set<string>(),
      questionQueue: [],
      entryMap: new Map<string, HistoryTopicQuestionEntry & { lastTs: number }>(),
    };
    tp.count += 1;
    if (a.isCorrect) tp.correct += 1;
    if (!tp.questionIds.has(a.questionId)) {
      tp.questionIds.add(a.questionId);
      tp.questionQueue.push({ section: a.section, id: a.questionId });
    }
    const existingEntry = tp.entryMap.get(a.questionId);
    if (!existingEntry) {
      tp.entryMap.set(a.questionId, {
        section: a.section,
        id: a.questionId,
        lastIsCorrect: a.isCorrect,
        correctCount: a.isCorrect ? 1 : 0,
        attemptCount: 1,
        lastTs: a.timestamp,
      });
    } else {
      existingEntry.attemptCount += 1;
      if (a.isCorrect) existingEntry.correctCount += 1;
      if (a.timestamp >= existingEntry.lastTs) {
        existingEntry.lastIsCorrect = a.isCorrect;
        existingEntry.lastTs = a.timestamp;
      }
    }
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
        .map(([topic, s]) => ({
          topic,
          count: s.count,
          correct: s.correct,
          questionQueue: s.questionQueue,
          questionEntries: Array.from(s.entryMap.values()).map(
            ({ lastTs: _lastTs, ...rest }) => rest
          ),
        }))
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
 * Deleted / retired question IDs kept strictly for backward-compatible
 * filtering of historical attempts and review queues (IDs are never reused).
 */
export const DEPRECATED_QUESTION_IDS: ReadonlySet<string> = new Set([
  'j-69',
  'j-192',
  'j-223',
  'j-260',
  'j-323',
  'j-324',
]);

export function isDeprecatedQuestionId(id: string): boolean {
  return DEPRECATED_QUESTION_IDS.has(id);
}

/**
 * Returns today's unresolved wrong questions from 今日の仕訳 ('today') and
 * サクッと一題 ('quick'). Chronological scan: a wrong answer in 'today' or
 * 'quick' adds the question, and a later correct answer in ANY mode resolves it.
 */
export function getTodayDailyQuickWrongQueue(
  attempts: AttemptRecord[],
  now = Date.now()
): { section: SectionType; id: string }[] {
  const todayKey = getLocalDateKey(now);
  const todayAttempts = attempts
    .filter(
      (a) =>
        getLocalDateKey(a.timestamp) === todayKey &&
        !isDeprecatedQuestionId(a.questionId)
    )
    .sort((a, b) => a.timestamp - b.timestamp);

  const pending = new Map<string, SectionType>();
  for (const a of todayAttempts) {
    if (!a.isCorrect && (a.mode === 'today' || a.mode === 'quick')) {
      pending.set(a.questionId, a.section);
    } else if (a.isCorrect && pending.has(a.questionId)) {
      pending.delete(a.questionId);
    }
  }

  return Array.from(pending.entries()).map(([id, section]) => ({ section, id }));
}
