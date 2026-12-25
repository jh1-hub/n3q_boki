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

/**
 * 今日の仕訳5題:
 * 第1問（仕訳）から5題を自動配合。
 * 復習期限が到来している仕訳問題を優先しつつ、当日解答済みの問題を可能な限り避け、
 * 直近10題の正答率に応じて難易度を調整する。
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

  // Exclude just-finished session items first so "別の新しく5題" always feels fresh
  const withoutExcluded =
    excludeIds && excludeIds.size > 0
      ? JOURNAL_QUESTIONS.filter((q) => !excludeIds.has(q.id))
      : JOURNAL_QUESTIONS;
  const basePool = withoutExcluded.length >= 5 ? withoutExcluded : JOURNAL_QUESTIONS;

  // Prefer questions not yet solved today (still keep due reviews available if pool is small)
  const freshPool = basePool.filter(
    (q) => !answeredTodayIds.has(q.id) || dueIds.has(q.id)
  );
  const pool = freshPool.length >= 5 ? freshPool : basePool;

  // Pick 2 fresh dynamic random-number calculation questions (preferring templates not just seen)
  const excludedTemplateIds = new Set(
    Array.from(excludeIds ?? []).map((id) => id.split('~')[0])
  );
  const eligibleTemplates = DYNAMIC_JOURNAL_TEMPLATES.filter(
    (t) => !excludedTemplateIds.has(t.id)
  );
  const tplPool =
    eligibleTemplates.length >= 2 ? eligibleTemplates : DYNAMIC_JOURNAL_TEMPLATES;
  const shuffledTpls = [...tplPool].sort(() => Math.random() - 0.5);
  const dynamicPicked = shuffledTpls.slice(0, 2).map((t) => ({
    section: 'q1' as const,
    id: createDynamicInstanceId(t.id),
  }));

  // Pick remaining 3 from static pool (prioritizing due reviews & adapting difficulty)
  const staticCount = 5 - dynamicPicked.length;
  const picked = weightedPick(
    pool,
    staticCount,
    getRecommendedDifficultyWeights(attempts, 'q1'),
    dueIds
  );

  // Interleave gently so random calculation problems don't cluster at the very end
  const staticItems = picked.map((q) => ({ section: 'q1' as const, id: q.id }));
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
