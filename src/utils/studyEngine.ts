import {
  createDynamicInstanceId,
  DYNAMIC_JOURNAL_TEMPLATES,
} from '../data/dynamicJournalTemplates';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { Q2_FULL_SETS, Q3_FULL_SETS } from '../data/tableUnits';
import type {
  AttemptRecord,
  Difficulty,
  MockExamSet,
  ReviewItem,
  SectionType,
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
 * 苦手トップ分野5題（履歴が足りない場合は未出題の仕訳5題を自動選出）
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
    const pool = inTopic.length >= 5 ? inTopic : inTopicAll;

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
      if (picked.length >= 5) break;
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      picked.push(q);
    }

    return {
      kind: 'weak',
      title: `苦手克服：${weak.topic} 5題`,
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
  const basePool = eligible.length >= 5 ? eligible : JOURNAL_QUESTIONS;
  const unattempted = shuffle(basePool.filter((q) => !lastAttemptAt.has(q.id)));
  const olderAttempted = basePool
    .filter((q) => lastAttemptAt.has(q.id))
    .sort((a, b) => (lastAttemptAt.get(a.id) ?? 0) - (lastAttemptAt.get(b.id) ?? 0));
  const picked = [...unattempted, ...olderAttempted].slice(0, 5);

  return {
    kind: 'unattempted',
    title: '未出題の仕訳5題',
    topic: null,
    rate: null,
    queue: picked.map((q) => ({ section: 'q1' as const, id: q.id })),
  };
}

/**
 * 今日の仕訳5題:
 * 第1問（仕訳）から5題を自動配合。
 * 復習期限が到来している仕訳問題を優先しつつ、未出題の静的問題を優先して
 * 全334問を満遍なく回りやすくする。直近10題の正答率に応じて難易度を調整する。
 */
export function buildDailyFiveJournalQueue(
  attempts: AttemptRecord[],
  reviewQueue: ReviewItem[],
  excludeIds?: Set<string>
): { section: 'q1'; id: string }[] {
  const now = Date.now();
  const todayKey = getLocalDateKey(now);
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
      ? JOURNAL_QUESTIONS.filter((q) => !excludeIds.has(q.id))
      : JOURNAL_QUESTIONS;
  const basePool = withoutExcluded.length >= 5 ? withoutExcluded : JOURNAL_QUESTIONS;

  // Prefer questions not yet solved today (still keep due reviews available)
  const freshPool = basePool.filter(
    (q) => !answeredTodayIds.has(q.id) || dueIds.has(q.id)
  );
  const pool = freshPool.length >= 5 ? freshPool : basePool;

  // Pick 2 fresh dynamic random-number calculation questions (preferring templates not just seen today)
  const excludedTemplateIds = new Set(
    Array.from(excludeIds ?? []).map((id) => id.split('~')[0])
  );
  const unseenTodayTemplates = DYNAMIC_JOURNAL_TEMPLATES.filter(
    (t) => !excludedTemplateIds.has(t.id) && !todayDynamicTemplates.has(t.id)
  );
  const eligibleTemplates = DYNAMIC_JOURNAL_TEMPLATES.filter(
    (t) => !excludedTemplateIds.has(t.id)
  );
  const tplPool =
    unseenTodayTemplates.length >= 2
      ? unseenTodayTemplates
      : eligibleTemplates.length >= 2
      ? eligibleTemplates
      : DYNAMIC_JOURNAL_TEMPLATES;
  const shuffledTpls = [...tplPool].sort(() => Math.random() - 0.5);
  const dynamicPicked = shuffledTpls.slice(0, 2).map((t) => ({
    section: 'q1' as const,
    id: createDynamicInstanceId(t.id),
  }));

  // Pick remaining 3 from static pool:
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
      // Take all remaining unattempted first, then fill with least-recently-attempted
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
export function generateRandomMockExam(): MockExamSet {
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const basics = shuffle(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'basic')).slice(0, 5);
  const standards = shuffle(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'standard')).slice(0, 6);
  const advanced = shuffle(JOURNAL_QUESTIONS.filter((q) => q.difficulty === 'advanced')).slice(0, 4);

  const q1Ids = [...basics, ...standards, ...advanced].map((q) => q.id);
  const q2Set = Q2_FULL_SETS[Math.floor(Math.random() * Q2_FULL_SETS.length)];
  const q3Set = Q3_FULL_SETS[Math.floor(Math.random() * Q3_FULL_SETS.length)];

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
