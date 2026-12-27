import type { AppSettings, ScoringScheme } from '../types';

export interface ScoringSchemeWeights {
  scheme: ScoringScheme;
  q1: number;
  q2: number;
  q3: number;
  label: string;
  shortLabel: string;
  periodNote: string;
}

export const SCORING_WEIGHTS: Record<ScoringScheme, ScoringSchemeWeights> = {
  current: {
    scheme: 'current',
    q1: 45,
    q2: 20,
    q3: 35,
    label: '現行配点（〜2027年3月）',
    shortLabel: '現行 45・20・35',
    periodNote: '第175回（2027年2月28日）を含む2027年3月31日までの試験に適用',
  },
  '2027': {
    scheme: '2027',
    q1: 45,
    q2: 25,
    q3: 30,
    label: '新配点（2027年4月〜）',
    shortLabel: '新配点 45・25・30',
    periodNote: '2027年4月1日以降のネット・統一・団体試験に適用',
  },
};

export function getScoringSchemeWeights(scheme?: ScoringScheme): ScoringSchemeWeights {
  return scheme === 'current' ? SCORING_WEIGHTS.current : SCORING_WEIGHTS['2027'];
}

export function getRecommendedScoringScheme(
  examDate?: string | null,
  now = Date.now()
): ScoringScheme {
  if (examDate && /^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
    return examDate < '2027-04-01' ? 'current' : '2027';
  }
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` < '2027-04-01' ? 'current' : '2027';
}

export function resolveScoringScheme(
  settings: Pick<AppSettings, 'scoringScheme' | 'examDate'>,
  now = Date.now()
): ScoringScheme {
  if (settings.scoringScheme === 'current' || settings.scoringScheme === '2027') {
    return settings.scoringScheme;
  }
  return getRecommendedScoringScheme(settings.examDate, now);
}

/**
 * Scales a table unit's raw score (e.g. 25pt or 30pt) to the selected exam scheme max (e.g. 20pt or 35pt).
 */
export function scaleSectionScore(rawScore: number, rawMax: number, targetMax: number): number {
  if (rawMax <= 0 || rawMax === targetMax) return rawScore;
  return Math.round((rawScore / rawMax) * targetMax);
}
