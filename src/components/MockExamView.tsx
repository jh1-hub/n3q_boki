import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Pause,
  Play,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { FIXED_MOCK_EXAMS } from '../data/mockExams';
import { getAdjustingEntries } from '../data/q3AdjustingEntries';
import { Q2_FULL_SETS, Q3_FULL_SETS } from '../data/tableUnits';
import type {
  AppSettings,
  JournalUserAnswer,
  MockExamRecord,
  MockExamSet,
  QuestionFontSize,
  ScoringScheme,
  TableUserAnswer,
} from '../types';
import type { MockExamDraft } from '../utils/db';
import {
  emptyJournalAnswer,
  emptyTableAnswer,
  formatNumber,
  getJournalIncompleteIssues,
  gradeJournalQuestion,
  gradeTableUnit,
  isJournalAnswered,
} from '../utils/scoring';
import {
  getScoringSchemeWeights,
  resolveScoringScheme,
  scaleSectionScore,
  SCORING_WEIGHTS,
} from '../utils/scoringScheme';
import { generateRandomMockExam } from '../utils/studyEngine';
import { JournalEditor } from './JournalEditor';
import { JournalMemoPad } from './JournalMemoPad';
import { TableUnitView } from './TableUnitView';

const EXAM_DURATION_SEC = 60 * 60;

/* ===================== SELECT SCREEN ===================== */
export const MockSelectView: React.FC<{
  settings: AppSettings;
  mockExams?: MockExamRecord[];
  onUpdateSettings: (next: AppSettings) => void;
  hasDraft: boolean;
  onResumeDraft: () => void;
  onStartExam: (set: MockExamSet, kind: 'fixed' | 'random') => void;
}> = ({ settings, mockExams = [], onUpdateSettings, hasDraft, onResumeDraft, onStartExam }) => {
  const activeScheme = resolveScoringScheme(settings);
  const weights = getScoringSchemeWeights(activeScheme);

  const pastStyleExams = useMemo(
    () => FIXED_MOCK_EXAMS.filter((s) => s.category === 'past_style'),
    []
  );
  const expectedExams = useMemo(
    () => FIXED_MOCK_EXAMS.filter((s) => s.category !== 'past_style'),
    []
  );

  const handleSelectScheme = (scheme: ScoringScheme) => {
    onUpdateSettings({ ...settings, scoringScheme: scheme });
  };

  return (
    <div className="space-y-6 fade-in-fast">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">CBT模擬試験</h1>
        <p className="text-xs text-slate-500 mt-1">
          {weights.label}（第1問{weights.q1}点 · 第2問{weights.q2}点 · 第3問{weights.q3}点 = 100点 / 70点合格 / 60分）
        </p>
      </div>

      {/* Scoring scheme selector */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900">採点配点の形式</p>
          <div
            className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 gap-1"
            role="group"
            aria-label="配点形式の選択"
          >
            {(['current', '2027'] as const).map((scheme) => {
              const info = SCORING_WEIGHTS[scheme];
              const selected = activeScheme === scheme;
              return (
                <button
                  key={scheme}
                  type="button"
                  onClick={() => handleSelectScheme(scheme)}
                  aria-pressed={selected}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#1E3A8A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {info.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {weights.periodNote}。第2・3問の問題素材は共通（素点25点・30点）で、現行配点を選択時は自動的に20点・35点満点へ換算して採点します。
        </p>
      </section>

      {hasDraft && (
        <div className="rounded-xl border border-blue-300 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-blue-950 font-medium">
            途中保存されている模擬試験があります。
          </p>
          <button
            type="button"
            onClick={onResumeDraft}
            className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-blue-900 shrink-0"
          >
            続きから再開する
          </button>
        </div>
      )}

      {/* Physical calculator setting */}
      <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 cursor-pointer">
        <div>
          <p className="text-sm font-medium text-slate-900">実物電卓で解く（内蔵電卓を隠す）</p>
          <p className="text-xs text-slate-500 mt-0.5">
            本番試験と同じ環境で時間配分を練習できます。
          </p>
        </div>
        <input
          type="checkbox"
          checked={settings.hideCalcInExam}
          onChange={(e) =>
            onUpdateSettings({ ...settings, hideCalcInExam: e.target.checked })
          }
          className="h-5 w-5 rounded border-slate-300 text-blue-700 shrink-0"
        />
      </label>

      {/* Random Balanced Set */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Shuffle className="w-4 h-4 text-[#1E3A8A]" />
            <span>ランダム組立て模試（60分）</span>
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            第1問は難度バランス調整して15問抽選、第2・3問は検証済みの大問セット単位で組み合わせます。
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartExam(generateRandomMockExam(mockExams, activeScheme), 'random')}
          className="min-h-[46px] px-5 rounded-xl bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-blue-900 whitespace-nowrap shrink-0"
        >
          ランダム模試を開始
        </button>
      </div>

      {/* Past-Style Sets */}
      {pastStyleExams.length > 0 && (
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              過去問類題模試（{pastStyleExams.length}セット）
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              ※第157回以降の本試験問題は非公開のため、公式サンプル問題・過去の定番形式・出題傾向をもとに作成したオリジナル類題です。
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {pastStyleExams.map((set) => (
              <button
                key={set.id}
                type="button"
                onClick={() => onStartExam(set, 'fixed')}
                className="text-left rounded-2xl border border-teal-200/80 bg-white p-5 hover:border-teal-500 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-500">{set.difficultyLabel} · 60分</p>
                  <h3 className="text-base font-semibold text-slate-900">{set.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{set.description}</p>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#0F766E] pt-2 border-t border-slate-100">
                  <span>試験を開始する</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Fixed Expected Sets */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">
          固定予想模試セット（{expectedExams.length}セット）
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {expectedExams.map((set) => (
            <button
              key={set.id}
              type="button"
              onClick={() => onStartExam(set, 'fixed')}
              className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-500 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs text-slate-500">{set.difficultyLabel} · 60分</p>
                <h3 className="text-base font-semibold text-slate-900">{set.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{set.description}</p>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#1E3A8A] pt-2 border-t border-slate-100">
                <span>試験を開始する</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ===================== ACTIVE CBT EXAM SCREEN ===================== */
export interface ExamFinishPayload {
  record: MockExamRecord;
  q1Answers: Record<string, JournalUserAnswer>;
  q2Answer: TableUserAnswer;
  q3Answer: TableUserAnswer;
}

export const MockExamActiveView: React.FC<{
  draft: MockExamDraft;
  hideCalc: boolean;
  questionFontSize: QuestionFontSize;
  onChangeFontSize: (size: QuestionFontSize) => void;
  onSaveDraft: (next: MockExamDraft) => void;
  onFinish: (payload: ExamFinishPayload) => void;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc: () => void;
}> = ({
  draft,
  hideCalc,
  questionFontSize,
  onChangeFontSize,
  onSaveDraft,
  onFinish,
  onFocusAmount,
  onOpenCalc,
}) => {
  const [sectionTab, setSectionTab] = useState<'q1' | 'q2' | 'q3' | 'overview'>('q1');
  const [q1Idx, setQ1Idx] = useState(0);
  const [showConfirmFinish, setShowConfirmFinish] = useState(false);

  const scheme: ScoringScheme = draft.scoringScheme ?? '2027';
  const weights = getScoringSchemeWeights(scheme);
  const [isPaused, setIsPaused] = useState<boolean>(!!draft.paused);

  const q1List = useMemo(
    () =>
      draft.q1Ids
        .map((id) => JOURNAL_QUESTIONS.find((q) => q.id === id))
        .filter((q): q is NonNullable<typeof q> => !!q),
    [draft.q1Ids]
  );
  const q2Unit = useMemo(() => Q2_FULL_SETS.find((u) => u.id === draft.q2Id)!, [draft.q2Id]);
  const q3Unit = useMemo(() => Q3_FULL_SETS.find((u) => u.id === draft.q3Id)!, [draft.q3Id]);

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const sectionTabRef = useRef(sectionTab);
  sectionTabRef.current = sectionTab;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const submittedRef = useRef(false);
  const lastTickAtRef = useRef<number>(Date.now());
  const onSaveDraftRef = useRef(onSaveDraft);
  onSaveDraftRef.current = onSaveDraft;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const submitExam = useCallback(
    (currentDraft: MockExamDraft) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const activeScheme = currentDraft.scoringScheme ?? '2027';
      const activeWeights = getScoringSchemeWeights(activeScheme);

      const q1Graded = q1List.map((q) => ({
        id: q.id,
        res: gradeJournalQuestion(q, currentDraft.q1Answers[q.id]),
      }));
      const q1Score = q1Graded.reduce((sum, item) => sum + item.res.earnedPoints, 0);
      const wrongQ1Ids = q1Graded.filter((item) => !item.res.isCorrect).map((item) => item.id);

      const q2Graded = gradeTableUnit(q2Unit, currentDraft.q2Answer);
      const rawQ2Score = q2Graded.earnedPoints;
      const q2Score = scaleSectionScore(rawQ2Score, q2Graded.maxPoints, activeWeights.q2);
      const q2WrongBlankIds = q2Unit.blanks
        .filter((b) => !q2Graded.blankResults[b.id]?.isCorrect)
        .map((b) => b.id);

      const q3Graded = gradeTableUnit(q3Unit, currentDraft.q3Answer);
      const rawQ3Score = q3Graded.earnedPoints;
      const q3Score = scaleSectionScore(rawQ3Score, q3Graded.maxPoints, activeWeights.q3);
      const q3WrongBlankIds = q3Unit.blanks
        .filter((b) => !q3Graded.blankResults[b.id]?.isCorrect)
        .map((b) => b.id);

      const totalScore = q1Score + q2Score + q3Score;
      const elapsed = Math.min(
        EXAM_DURATION_SEC,
        Math.max(1, EXAM_DURATION_SEC - currentDraft.remainingSec)
      );
      const sectionTimeSec = currentDraft.sectionTimeSec;

      onFinishRef.current({
        record: {
          id: `exam-${Date.now()}`,
          setId: currentDraft.setId,
          title: currentDraft.title,
          kind: currentDraft.kind,
          q1Score,
          q2Score,
          q3Score,
          totalScore,
          passed: totalScore >= 70,
          durationSec: elapsed,
          completedAt: Date.now(),
          q1Ids: currentDraft.q1Ids,
          q2Id: currentDraft.q2Id,
          q3Id: currentDraft.q3Id,
          scoringScheme: activeScheme,
          rawQ2Score,
          rawQ3Score,
          ...(sectionTimeSec ? { sectionTimeSec } : {}),
          wrongQ1Ids,
          q2WrongBlankIds,
          q3WrongBlankIds,
        },
        q1Answers: currentDraft.q1Answers,
        q2Answer: currentDraft.q2Answer,
        q3Answer: currentDraft.q3Answer,
      });
    },
    [q1List, q2Unit, q3Unit]
  );

  const togglePause = useCallback(() => {
    const cur = draftRef.current;
    const now = Date.now();
    if (!pausedRef.current) {
      const rem = cur.endAt
        ? Math.max(0, Math.ceil((cur.endAt - now) / 1000))
        : cur.remainingSec;
      pausedRef.current = true;
      setIsPaused(true);
      onSaveDraftRef.current({
        ...cur,
        remainingSec: rem,
        paused: true,
        endAt: undefined,
      });
    } else {
      const nextEndAt = now + Math.max(0, cur.remainingSec) * 1000;
      lastTickAtRef.current = now;
      pausedRef.current = false;
      setIsPaused(false);
      onSaveDraftRef.current({
        ...cur,
        paused: false,
        endAt: nextEndAt,
      });
    }
  }, []);

  // Ensure legacy drafts without endAt immediately get a wall-clock target when running
  useEffect(() => {
    const cur = draftRef.current;
    if (!cur.paused && !cur.endAt) {
      const now = Date.now();
      lastTickAtRef.current = now;
      onSaveDraftRef.current({
        ...cur,
        endAt: now + Math.max(0, cur.remainingSec) * 1000,
        paused: false,
      });
    }
  }, []);

  // Wall-clock accurate countdown timer (immune to background throttling/sleep) + visibility sync
  useEffect(() => {
    const syncClock = () => {
      if (pausedRef.current || submittedRef.current) return;
      const cur = draftRef.current;
      const now = Date.now();
      const endAt = cur.endAt ?? now + Math.max(0, cur.remainingSec) * 1000;
      const nextRemaining = Math.max(0, Math.ceil((endAt - now) / 1000));

      const deltaSec = Math.floor((now - lastTickAtRef.current) / 1000);
      if (deltaSec < 1 && nextRemaining === cur.remainingSec && cur.endAt) return;

      const prevSec = cur.sectionTimeSec ?? { q1: 0, q2: 0, q3: 0 };
      const tab = sectionTabRef.current;
      let nextSectionTime = prevSec;
      if (deltaSec >= 1) {
        lastTickAtRef.current += deltaSec * 1000;
        // Clamp huge jump (e.g. device sleep) to actual remaining time budget
        const addedSec = Math.min(deltaSec, Math.max(0, cur.remainingSec - nextRemaining) || deltaSec);
        if (addedSec > 0 && (tab === 'q1' || tab === 'q2' || tab === 'q3')) {
          nextSectionTime = { ...prevSec, [tab]: prevSec[tab] + addedSec };
        }
      }

      if (nextRemaining <= 0) {
        submitExam({ ...cur, remainingSec: 0, endAt, paused: false, sectionTimeSec: nextSectionTime });
        return;
      }

      onSaveDraftRef.current({
        ...cur,
        endAt,
        paused: false,
        remainingSec: nextRemaining,
        sectionTimeSec: nextSectionTime,
      });
    };

    lastTickAtRef.current = Date.now();
    const id = window.setInterval(syncClock, 500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [submitExam]);

  const mins = Math.floor(draft.remainingSec / 60);
  const secs = draft.remainingSec % 60;
  const timeText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isLowTime = draft.remainingSec <= 300;

  const q1AnsweredCount = q1List.filter((q) => isJournalAnswered(draft.q1Answers[q.id])).length;
  const q1PartialCount = q1List.filter((q) => {
    const ans = draft.q1Answers[q.id];
    return isJournalAnswered(ans) && getJournalIncompleteIssues(ans).length > 0;
  }).length;
  const q2AnsweredCount = q2Unit.blanks.filter(
    (b) => (draft.q2Answer.blanks[b.id] ?? '').trim() !== ''
  ).length;
  const q3AnsweredCount = q3Unit.blanks.filter(
    (b) => (draft.q3Answer.blanks[b.id] ?? '').trim() !== ''
  ).length;
  const q1Unanswered = q1List.length - q1AnsweredCount;
  const q2Unanswered = q2Unit.blanks.length - q2AnsweredCount;
  const q3Unanswered = q3Unit.blanks.length - q3AnsweredCount;
  const hasExamBlanks = q1Unanswered > 0 || q1PartialCount > 0 || q2Unanswered > 0 || q3Unanswered > 0;

  const activeQ1 = q1List[q1Idx];
  const activeFlagKey = `q1-${activeQ1?.id}`;

  return (
    <div className="min-h-screen bg-[#EDF1F6] flex flex-col">
      {/* Authentic White/Blue/Gray CBT Header */}
      <header className="sticky top-0 z-30 bg-[#1E3A8A] text-white px-3 sm:px-6 h-14 flex items-center justify-between gap-3 border-b border-blue-950">
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-bold text-sm tracking-tight whitespace-nowrap shrink-0">
            BOKI 3 模試
          </span>
          <span className="hidden md:inline text-xs text-blue-200 truncate">
            {draft.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-mono tabular-nums text-sm font-semibold ${
              isPaused
                ? 'bg-amber-500 text-slate-950'
                : isLowTime
                ? 'bg-rose-600 text-white'
                : 'bg-blue-900/70 text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{timeText}</span>
          </div>

          <button
            type="button"
            onClick={togglePause}
            aria-label={isPaused ? 'タイマーを再開' : 'タイマーを一時停止'}
            className="min-h-[36px] px-2 rounded bg-blue-800 hover:bg-blue-700 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isPaused ? '再開' : '停止'}</span>
          </button>

          {!hideCalc && (
            <button
              type="button"
              onClick={onOpenCalc}
              className="min-h-[36px] px-2.5 rounded bg-blue-800 hover:bg-blue-700 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">電卓</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowConfirmFinish(true)}
            className="min-h-[36px] px-3 rounded bg-white text-[#1E3A8A] hover:bg-blue-50 text-xs font-bold whitespace-nowrap"
          >
            試験終了
          </button>
        </div>
      </header>

      {/* Section tabs bar with font-size switcher */}
      <nav className="bg-white border-b border-slate-300 px-3 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1">
            {[
              {
                id: 'q1' as const,
                label: `第1問 (${q1AnsweredCount}/${q1List.length})`,
                hasFlag: q1List.some((q) => !!draft.flagged[`q1-${q.id}`]),
              },
              {
                id: 'q2' as const,
                label: `第2問 (${q2AnsweredCount}/${q2Unit.blanks.length})`,
                hasFlag: !!draft.flagged[`q2-${q2Unit.id}`],
              },
              {
                id: 'q3' as const,
                label: `第3問 (${q3AnsweredCount}/${q3Unit.blanks.length})`,
                hasFlag: !!draft.flagged[`q3-${q3Unit.id}`],
              },
              { id: 'overview' as const, label: '解答状況確認', hasFlag: false },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`px-3 min-h-[44px] text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  sectionTab === tab.id
                    ? 'border-[#1E3A8A] text-[#1E3A8A] bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.hasFlag && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-label="見直しあり" />
                )}
              </button>
            ))}
          </div>

          <div
            className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 shrink-0"
            role="group"
            aria-label="文字サイズ切替"
          >
            {(
              [
                { value: 'sm', label: '小' },
                { value: 'md', label: '標準' },
                { value: 'lg', label: '大' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeFontSize(opt.value)}
                aria-pressed={questionFontSize === opt.value}
                className={`min-h-[28px] px-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  questionFontSize === opt.value
                    ? 'bg-[#1E3A8A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main CBT Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-5 pb-20">
        {sectionTab === 'q1' && activeQ1 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Number palette */}
            <aside className="lg:col-span-3 bg-white border border-slate-300 rounded p-3 order-2 lg:order-1">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                第1問 設問一覧（45点）
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {q1List.map((q, i) => {
                  const answered = isJournalAnswered(draft.q1Answers[q.id]);
                  const flagged = !!draft.flagged[`q1-${q.id}`];
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQ1Idx(i)}
                      className={`min-h-[38px] rounded border font-mono text-xs font-semibold relative transition-colors ${
                        i === q1Idx
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : answered
                          ? 'bg-blue-50 text-blue-900 border-blue-300'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {i + 1}
                      {flagged && (
                        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Question panel */}
            <section className="lg:col-span-9 bg-white border border-slate-300 rounded p-4 sm:p-6 space-y-5 order-1 lg:order-2">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="text-xs text-slate-500">
                    第1問 問{q1Idx + 1} / {q1List.length}（3点）
                  </p>
                  <p
                    className={`text-slate-900 mt-1.5 leading-relaxed ${
                      questionFontSize === 'sm'
                        ? 'text-xs sm:text-[13px]'
                        : questionFontSize === 'lg'
                        ? 'text-[16px] sm:text-[19px] leading-[1.7]'
                        : 'text-sm sm:text-base'
                    }`}
                  >
                    {activeQ1.prompt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSaveDraft({
                      ...draft,
                      flagged: {
                        ...draft.flagged,
                        [activeFlagKey]: !draft.flagged[activeFlagKey],
                      },
                    })
                  }
                  className={`min-h-[36px] px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1 shrink-0 ${
                    draft.flagged[activeFlagKey]
                      ? 'bg-amber-50 border-amber-400 text-amber-800'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>見直す</span>
                </button>
              </div>

              <JournalEditor
                question={activeQ1}
                answer={draft.q1Answers[activeQ1.id] ?? emptyJournalAnswer(activeQ1)}
                onChange={(next) =>
                  onSaveDraft({
                    ...draft,
                    q1Answers: { ...draft.q1Answers, [activeQ1.id]: next },
                  })
                }
                mode="exam"
                fontSize={questionFontSize}
                onFocusAmount={onFocusAmount}
                onOpenCalc={onOpenCalc}
                showCalcButton={!hideCalc}
              />

              <JournalMemoPad key={`exam-memo-${activeQ1.id}`} examMode />

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={q1Idx === 0}
                  onClick={() => setQ1Idx((i) => Math.max(0, i - 1))}
                  className="min-h-[40px] px-4 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  前の問
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (q1Idx + 1 < q1List.length) setQ1Idx((i) => i + 1);
                    else setSectionTab('q2');
                  }}
                  className="min-h-[40px] px-5 rounded bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-blue-900"
                >
                  {q1Idx + 1 < q1List.length ? '次の問へ' : '第2問へ進む'}
                </button>
              </div>
            </section>
          </div>
        )}

        {sectionTab === 'q2' && (
          <section className="bg-white border border-slate-300 rounded p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs text-slate-500">第2問（{weights.q2}点）</p>
                <h2
                  className={`font-bold text-slate-900 mt-0.5 ${
                    questionFontSize === 'sm'
                      ? 'text-sm sm:text-base'
                      : questionFontSize === 'lg'
                      ? 'text-lg sm:text-xl'
                      : 'text-base sm:text-lg'
                  }`}
                >
                  {q2Unit.title}
                </h2>
                <p
                  className={`text-slate-700 mt-1 ${
                    questionFontSize === 'sm'
                      ? 'text-xs'
                      : questionFontSize === 'lg'
                      ? 'text-sm sm:text-base leading-relaxed'
                      : 'text-xs sm:text-sm'
                  }`}
                >
                  {q2Unit.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const flagKey = `q2-${q2Unit.id}`;
                  onSaveDraft({
                    ...draft,
                    flagged: { ...draft.flagged, [flagKey]: !draft.flagged[flagKey] },
                  });
                }}
                className={`min-h-[36px] px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1 shrink-0 ${
                  draft.flagged[`q2-${q2Unit.id}`]
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>見直す</span>
              </button>
            </div>

            <TableUnitView
              unit={q2Unit}
              answer={draft.q2Answer}
              onChange={(next) => onSaveDraft({ ...draft, q2Answer: next })}
              mode="exam"
              fontSize={questionFontSize}
              onFocusAmount={onFocusAmount}
              onOpenCalc={onOpenCalc}
              showCalcButton={!hideCalc}
            />

            <JournalMemoPad key={`exam-memo-q2-${q2Unit.id}`} examMode />

            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSectionTab('q1')}
                className="min-h-[40px] px-4 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700"
              >
                第1問へ
              </button>
              <button
                type="button"
                onClick={() => setSectionTab('q3')}
                className="min-h-[40px] px-5 rounded bg-[#1E3A8A] text-white text-xs font-semibold"
              >
                第3問へ進む
              </button>
            </div>
          </section>
        )}

        {sectionTab === 'q3' && (
          <section className="bg-white border border-slate-300 rounded p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs text-slate-500">第3問（{weights.q3}点）</p>
                <h2
                  className={`font-bold text-slate-900 mt-0.5 ${
                    questionFontSize === 'sm'
                      ? 'text-sm sm:text-base'
                      : questionFontSize === 'lg'
                      ? 'text-lg sm:text-xl'
                      : 'text-base sm:text-lg'
                  }`}
                >
                  {q3Unit.title}
                </h2>
                <p
                  className={`text-slate-700 mt-1 ${
                    questionFontSize === 'sm'
                      ? 'text-xs'
                      : questionFontSize === 'lg'
                      ? 'text-sm sm:text-base leading-relaxed'
                      : 'text-xs sm:text-sm'
                  }`}
                >
                  {q3Unit.prompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const flagKey = `q3-${q3Unit.id}`;
                  onSaveDraft({
                    ...draft,
                    flagged: { ...draft.flagged, [flagKey]: !draft.flagged[flagKey] },
                  });
                }}
                className={`min-h-[36px] px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1 shrink-0 ${
                  draft.flagged[`q3-${q3Unit.id}`]
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>見直す</span>
              </button>
            </div>

            <TableUnitView
              unit={q3Unit}
              answer={draft.q3Answer}
              onChange={(next) => onSaveDraft({ ...draft, q3Answer: next })}
              mode="exam"
              fontSize={questionFontSize}
              onFocusAmount={onFocusAmount}
              onOpenCalc={onOpenCalc}
              showCalcButton={!hideCalc}
            />

            <JournalMemoPad key={`exam-memo-q3-${q3Unit.id}`} examMode />

            <div className="flex justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSectionTab('q2')}
                className="min-h-[40px] px-4 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700"
              >
                第2問へ
              </button>
              <button
                type="button"
                onClick={() => setSectionTab('overview')}
                className="min-h-[40px] px-5 rounded bg-[#1E3A8A] text-white text-xs font-semibold"
              >
                解答状況を確認する
              </button>
            </div>
          </section>
        )}

        {sectionTab === 'overview' && (
          <section className="bg-white border border-slate-300 rounded p-4 sm:p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2.5">
              解答状況の確認
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="border border-slate-200 rounded p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">第1問 仕訳（45点）</p>
                  {q1List.filter((q) => !!draft.flagged[`q1-${q.id}`]).length > 0 && (
                    <span className="text-[11px] font-medium text-amber-700 inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      {q1List.filter((q) => !!draft.flagged[`q1-${q.id}`]).length}
                    </span>
                  )}
                </div>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                  {q1AnsweredCount} / {q1List.length} 入力済
                </p>
                <button
                  type="button"
                  onClick={() => setSectionTab('q1')}
                  className="text-xs text-blue-700 font-semibold hover:underline"
                >
                  第1問へ戻る
                </button>
              </div>
              <div className="border border-slate-200 rounded p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">第2問 帳簿（{weights.q2}点）</p>
                  {draft.flagged[`q2-${q2Unit.id}`] && (
                    <span className="text-[11px] font-medium text-amber-700 inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      見直し
                    </span>
                  )}
                </div>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                  {q2AnsweredCount} / {q2Unit.blanks.length} 入力済
                </p>
                <button
                  type="button"
                  onClick={() => setSectionTab('q2')}
                  className="text-xs text-blue-700 font-semibold hover:underline"
                >
                  第2問へ戻る
                </button>
              </div>
              <div className="border border-slate-200 rounded p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">第3問 決算（{weights.q3}点）</p>
                  {draft.flagged[`q3-${q3Unit.id}`] && (
                    <span className="text-[11px] font-medium text-amber-700 inline-flex items-center gap-1">
                      <Flag className="w-3 h-3" />
                      見直し
                    </span>
                  )}
                </div>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                  {q3AnsweredCount} / {q3Unit.blanks.length} 入力済
                </p>
                <button
                  type="button"
                  onClick={() => setSectionTab('q3')}
                  className="text-xs text-blue-700 font-semibold hover:underline"
                >
                  第3問へ戻る
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmFinish(true)}
                className="min-h-[44px] px-6 rounded bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-blue-900"
              >
                試験を終了して採点する
              </button>
            </div>
          </section>
        )}
      </main>

      {/* End confirmation modal */}
      {showConfirmFinish && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  hasExamBlanks ? 'text-amber-600' : 'text-emerald-600'
                }`}
              />
              <div className="space-y-2 min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  {hasExamBlanks
                    ? '未入力の空欄があります。採点しますか？'
                    : '試験を終了して採点しますか？'}
                </h3>
                {hasExamBlanks ? (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 space-y-1 leading-relaxed">
                    <p>
                      未解答：第1問 {q1Unanswered}問 · 第2問 {q2Unanswered}空欄 · 第3問{' '}
                      {q3Unanswered}空欄
                    </p>
                    {q1PartialCount > 0 && (
                      <p>
                        ※第1問のうち {q1PartialCount} 問に、科目または金額が空欄の行があります。
                      </p>
                    )}
                    <p className="text-[11px] text-amber-800">
                      未入力の部分は不正解として採点されます。
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    すべての問題・空欄に入力済みです。採点結果を表示します。
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmFinish(false)}
                className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold ${
                  hasExamBlanks
                    ? 'bg-[#0F766E] text-white hover:bg-teal-800'
                    : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {hasExamBlanks ? '戻って入力する' : '解答に戻る'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfirmFinish(false);
                  submitExam(draft);
                }}
                className={`min-h-[42px] px-5 rounded-lg text-xs font-bold ${
                  hasExamBlanks
                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    : 'bg-[#1E3A8A] text-white hover:bg-blue-900'
                }`}
              >
                このまま採点する
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Pause curtain overlay (keeps question hidden while clock is stopped) */}
      {isPaused && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="一時停止中"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
              <Pause className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900">一時停止中</h3>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#1E3A8A]">
                残り {timeText}
              </p>
              <p className="text-xs text-slate-500">
                タイマーは停止しています。準備ができたら再開してください。
              </p>
            </div>
            <button
              type="button"
              onClick={togglePause}
              className="w-full min-h-[46px] rounded-xl bg-[#1E3A8A] text-white text-sm font-bold hover:bg-blue-900 inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>試験を再開する</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/* ===================== RESULT & EXPLANATION VIEW ===================== */
export const MockResultView: React.FC<{
  payload: ExamFinishPayload;
  onBackHome: () => void;
  onViewHistory: () => void;
  onRetryWrong?: (queue: { section: 'q1' | 'q2' | 'q3'; id: string }[]) => void;
}> = ({ payload, onBackHome, onViewHistory, onRetryWrong }) => {
  const [openQ1, setOpenQ1] = useState(false);
  const [openQ2, setOpenQ2] = useState(false);
  const [openQ3, setOpenQ3] = useState(false);

  const { record } = payload;
  const q1List = record.q1Ids
    .map((id) => JOURNAL_QUESTIONS.find((q) => q.id === id))
    .filter((q): q is NonNullable<typeof q> => !!q);
  const q2Unit = Q2_FULL_SETS.find((u) => u.id === record.q2Id)!;
  const q3Unit = Q3_FULL_SETS.find((u) => u.id === record.q3Id)!;

  const q2Res = gradeTableUnit(q2Unit, payload.q2Answer);
  const q3Res = gradeTableUnit(q3Unit, payload.q3Answer);

  const wrongQueue: { section: 'q1' | 'q2' | 'q3'; id: string }[] = [
    ...q1List
      .filter((q) => !gradeJournalQuestion(q, payload.q1Answers[q.id]).isCorrect)
      .map((q) => ({ section: 'q1' as const, id: q.id })),
    ...(!q2Res.isCorrect ? [{ section: 'q2' as const, id: q2Unit.id }] : []),
    ...(!q3Res.isCorrect ? [{ section: 'q3' as const, id: q3Unit.id }] : []),
  ];

  const mins = Math.floor(record.durationSec / 60);
  const secs = record.durationSec % 60;
  const fmtSec = (sec: number) => `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, '0')}秒`;

  return (
    <div className="space-y-6 fade-in-fast">
      {/* Score Summary */}
      <section
        className={`rounded-2xl border p-6 text-center space-y-3 ${
          record.passed
            ? 'bg-emerald-50 border-emerald-200'
            : 'bg-white border-slate-200'
        }`}
      >
        <p className="text-xs text-slate-600">
          {record.title} · 所要時間 {mins}分{secs}秒
        </p>
        <div className="flex items-baseline justify-center gap-2">
          <span className="font-mono tabular-nums text-5xl font-bold text-slate-900">
            {record.totalScore}
          </span>
          <span className="text-lg text-slate-500">/ 100点</span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-sm font-bold">
          {record.passed ? (
            <>
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              <span className="text-emerald-800">合格ライン到達（70点以上）</span>
            </>
          ) : (
            <>
              <XCircle className="w-5 h-5 text-rose-700" />
              <span className="text-rose-800">合格ラインまであと {70 - record.totalScore}点</span>
            </>
          )}
        </div>
      </section>

      {/* Section breakdown bars */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        {(() => {
          const weights = getScoringSchemeWeights(record.scoringScheme);
          return (
            <>
              <h2 className="text-sm font-semibold text-slate-900">
                大問別スコア（{weights.label}）
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    label: '第1問 仕訳',
                    score: record.q1Score,
                    max: weights.q1,
                    rawNote: null,
                    timeSec: record.sectionTimeSec?.q1,
                    targetMin: 15,
                  },
                  {
                    label: '第2問 帳簿',
                    score: record.q2Score,
                    max: weights.q2,
                    rawNote:
                      record.scoringScheme === 'current' && record.rawQ2Score !== undefined
                        ? `素点 ${record.rawQ2Score}/25 → ${weights.q2}点換算`
                        : null,
                    timeSec: record.sectionTimeSec?.q2,
                    targetMin: 15,
                  },
                  {
                    label: '第3問 決算',
                    score: record.q3Score,
                    max: weights.q3,
                    rawNote:
                      record.scoringScheme === 'current' && record.rawQ3Score !== undefined
                        ? `素点 ${record.rawQ3Score}/30 → ${weights.q3}点換算`
                        : null,
                    timeSec: record.sectionTimeSec?.q3,
                    targetMin: 30,
                  },
                ].map((row) => {
                  const pct = Math.round((row.score / row.max) * 100);
                  const overBudget =
                    row.timeSec !== undefined && row.timeSec > row.targetMin * 60;
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">
                          {row.score} / {row.max}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 70 ? 'bg-emerald-600' : 'bg-[#1E3A8A]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {row.rawNote && (
                        <p className="text-[11px] text-slate-500">{row.rawNote}</p>
                      )}
                      {row.timeSec !== undefined && (
                        <p
                          className={`text-[11px] font-mono tabular-nums ${
                            overBudget ? 'text-amber-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          時間 {fmtSec(row.timeSec)}（目安 {row.targetMin}分）
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}
        <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          この模試の解答・学習時間は履歴と復習リストへ自動で反映されています。
        </p>
      </section>

      {/* Expandable detailed explanations */}
      <div className="space-y-3">
        {/* Q1 */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenQ1((v) => !v)}
            className="w-full px-5 py-4 flex items-center justify-between text-left min-h-[54px] hover:bg-slate-50"
          >
            <span className="text-sm font-semibold text-slate-900">
              第1問 仕訳の解説（{record.q1Score}/45点）
            </span>
            {openQ1 ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
          </button>
          {openQ1 && (
            <div className="px-5 pb-4 divide-y divide-slate-100 text-xs">
              {q1List.map((q, i) => {
                const res = gradeJournalQuestion(q, payload.q1Answers[q.id]);
                return (
                  <div key={q.id} className="py-3 space-y-1">
                    <div className="flex items-center gap-2">
                      {res.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-700 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-900">問{i + 1}：{q.topic}</span>
                    </div>
                    <p className="text-slate-600">{q.prompt}</p>
                    <p className="font-mono tabular-nums text-slate-800">
                      正答：{q.debit.map((l) => `${l.account} ${formatNumber(l.amount)}`).join('・')} ／{' '}
                      {q.credit.map((l) => `${l.account} ${formatNumber(l.amount)}`).join('・')}
                    </p>
                    <p className="text-slate-500">{q.summary}</p>
                    {q.examTip && (
                      <p className="text-[#1E3A8A]">
                        ポイント：{q.examTip}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Q2 */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenQ2((v) => !v)}
            className="w-full px-5 py-4 flex items-center justify-between text-left min-h-[54px] hover:bg-slate-50"
          >
            <span className="text-sm font-semibold text-slate-900">
              第2問 {q2Unit.title}の解説（{record.q2Score}/{getScoringSchemeWeights(record.scoringScheme).q2}点）
            </span>
            {openQ2 ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
          </button>
          {openQ2 && (
            <div className="px-5 pb-4 divide-y divide-slate-100 text-xs">
              {q2Unit.blanks.map((b) => {
                const br = q2Res.blankResults[b.id];
                return (
                  <div key={b.id} className="py-2.5 space-y-0.5">
                    <p className="font-semibold text-slate-900">
                      {br.isCorrect ? '○ ' : '× '}
                      {b.label}（素点{b.points}点）
                    </p>
                    <p className="text-slate-600">
                      正答：{b.inputType === 'number' ? formatNumber(b.answer) : b.answer} — {b.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Q3 */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenQ3((v) => !v)}
            className="w-full px-5 py-4 flex items-center justify-between text-left min-h-[54px] hover:bg-slate-50"
          >
            <span className="text-sm font-semibold text-slate-900">
              第3問 {q3Unit.title}の解説（{record.q3Score}/{getScoringSchemeWeights(record.scoringScheme).q3}点）
            </span>
            {openQ3 ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
          </button>
          {openQ3 && (
            <div className="px-5 pb-4 space-y-3 text-xs">
              {(() => {
                const entries = getAdjustingEntries(q3Unit.id);
                if (!entries || entries.length === 0) return null;
                return (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <p className="px-3 py-2 text-[11px] font-semibold text-slate-800 bg-slate-50 border-b border-slate-200">
                      決算整理仕訳の答え合わせ
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-slate-50/70 text-slate-500">
                            <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200 whitespace-nowrap">項目</th>
                            <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200">借方</th>
                            <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200">貸方</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-800">
                          {entries.map((entry, idx) => (
                            <tr key={idx}>
                              <td className="px-2.5 py-1.5 text-slate-500 whitespace-nowrap align-top">{entry.label}</td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums align-top">
                                {entry.debit.map((l, i) => (
                                  <div key={i} className="whitespace-nowrap">{l.account} {formatNumber(l.amount)}</div>
                                ))}
                              </td>
                              <td className="px-2.5 py-1.5 font-mono tabular-nums align-top">
                                {entry.credit.map((l, i) => (
                                  <div key={i} className="whitespace-nowrap">{l.account} {formatNumber(l.amount)}</div>
                                ))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
              <div className="divide-y divide-slate-100">
                {q3Unit.blanks.map((b) => {
                  const br = q3Res.blankResults[b.id];
                  return (
                    <div key={b.id} className="py-2.5 space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        {br.isCorrect ? '○ ' : '× '}
                        {b.label}（{b.points}点）
                      </p>
                      <p className="text-slate-600">
                        正答：{b.inputType === 'number' ? formatNumber(b.answer) : b.answer} — {b.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 justify-end">
        {onRetryWrong && wrongQueue.length > 0 && (
          <button
            type="button"
            onClick={() => onRetryWrong(wrongQueue)}
            className="min-h-[46px] px-5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-teal-800"
          >
            間違えた問題だけ解き直す（{wrongQueue.length}問）
          </button>
        )}
        <button
          type="button"
          onClick={onViewHistory}
          className="min-h-[46px] px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          得点推移を見る
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[46px] px-6 rounded-xl bg-[#1E3A8A] text-white text-sm font-semibold hover:bg-blue-900"
        >
          ホームへ戻る
        </button>
      </div>
    </div>
  );
};
