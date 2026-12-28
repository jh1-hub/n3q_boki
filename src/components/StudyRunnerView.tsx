import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { CARD_MAP } from '../data/cardCatalog';
import { resolveJournalQuestion } from '../data/journalQuestions';
import { getAdjustingEntries } from '../data/q3AdjustingEntries';
import { resolveTableUnit } from '../data/tableUnits';
import type {
  AttemptRecord,
  CardOwnedRecord,
  JournalQuestion,
  JournalUserAnswer,
  QuestionFontSize,
  SectionType,
  TableUnit,
  TableUserAnswer,
} from '../types';
import type { DailyJournalDraft, StudySessionDraft } from '../utils/db';
import {
  emptyJournalAnswer,
  emptyTableAnswer,
  formatNumber,
  getJournalIncompleteIssues,
  gradeJournalQuestion,
  gradeTableUnit,
} from '../utils/scoring';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { getDifficultyLabel, getSectionLabel } from '../utils/studyEngine';
import { CardGachaOverlay } from './CardGachaOverlay';
import { JournalEditor } from './JournalEditor';
import { JournalMemoPad } from './JournalMemoPad';
import { TableUnitView } from './TableUnitView';

export interface StudySession {
  sessionKey: string;
  title: string;
  mode: 'today' | 'quick' | 'topic' | 'review';
  queue: { section: SectionType; id: string }[];
  initialDraft?: DailyJournalDraft | null;
  initialStudyDraft?: StudySessionDraft | null;
}

const PROMPT_FONT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-[12px] sm:text-[13px] leading-relaxed',
  md: 'text-[13.5px] sm:text-base leading-relaxed',
  lg: 'text-[16px] sm:text-[19px] leading-[1.7]',
};

const BODY_FONT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-[11px] sm:text-xs leading-relaxed',
  md: 'text-xs sm:text-sm leading-relaxed',
  lg: 'text-sm sm:text-base leading-relaxed',
};

function formatBlankDisplayValue(
  inputType: 'number' | 'select',
  raw: string | number | undefined,
  unitSuffix?: string
): string {
  if (raw === undefined || raw === null) return '（未入力）';
  const s = String(raw).trim();
  if (s === '') return '（未入力）';
  if (inputType === 'number') {
    const cleaned = Number(s.replace(/,/g, ''));
    return Number.isFinite(cleaned) ? `${formatNumber(cleaned)}${unitSuffix ?? ''}` : s;
  }
  return s;
}

const AdjustingEntriesTable: React.FC<{ unitId: string }> = ({ unitId }) => {
  const entries = getAdjustingEntries(unitId);
  if (!entries || entries.length === 0) return null;
  return (
    <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
      <p className="px-3 py-2 text-[11px] font-semibold text-slate-800 bg-slate-50 border-b border-slate-200">
        決算整理仕訳の答え合わせ
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-slate-50/70 text-slate-500">
              <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200 whitespace-nowrap">
                項目
              </th>
              <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200">
                借方
              </th>
              <th className="px-2.5 py-1.5 text-left font-semibold border-b border-slate-200">
                貸方
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-800">
            {entries.map((entry, idx) => (
              <tr key={idx}>
                <td className="px-2.5 py-1.5 text-slate-500 whitespace-nowrap align-top">
                  {entry.label}
                </td>
                <td className="px-2.5 py-1.5 font-mono tabular-nums align-top">
                  {entry.debit.map((l, i) => (
                    <div key={i} className="whitespace-nowrap">
                      {l.account} {formatNumber(l.amount)}
                    </div>
                  ))}
                </td>
                <td className="px-2.5 py-1.5 font-mono tabular-nums align-top">
                  {entry.credit.map((l, i) => (
                    <div key={i} className="whitespace-nowrap">
                      {l.account} {formatNumber(l.amount)}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const TableBlankReviewList: React.FC<{
  unit: TableUnit;
  result: ReturnType<typeof gradeTableUnit>;
}> = ({ unit, result }) => {
  const correctBlankCount = unit.blanks.filter(
    (b) => result.blankResults[b.id]?.isCorrect
  ).length;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 px-0.5">
        <span>空欄別の正誤・解説（全{unit.blanks.length}空欄）</span>
        <span className="font-mono tabular-nums">
          正解 {correctBlankCount} / {unit.blanks.length} · {result.earnedPoints} /{' '}
          {result.maxPoints}点
        </span>
      </div>
      <div className="space-y-1.5">
        {unit.blanks.map((blank) => {
          const br = result.blankResults[blank.id];
          const ok = br?.isCorrect ?? false;
          const userText = formatBlankDisplayValue(
            blank.inputType,
            br?.userValue,
            blank.unit
          );
          const expectedText = formatBlankDisplayValue(
            blank.inputType,
            br?.expected ?? blank.answer,
            blank.unit
          );
          return (
            <div
              key={blank.id}
              className={`rounded-xl border p-2.5 space-y-1 text-xs ${
                ok
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-rose-200 bg-rose-50/70 text-rose-950'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  )}
                  <span className="font-bold text-[11px] shrink-0">
                    {ok ? '正解' : '不正解'}
                  </span>
                  <span className="font-semibold text-slate-900 truncate">
                    {blank.label}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-600 shrink-0">
                  {ok ? blank.points : 0}/{blank.points}点
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums pl-5">
                <span className={ok ? 'text-emerald-900' : 'text-rose-800'}>
                  <span className="font-sans text-slate-600">あなた：</span>
                  {userText}
                </span>
                {!ok && (
                  <span className="text-emerald-800 font-semibold">
                    <span className="font-sans font-medium text-slate-600">正解：</span>
                    {expectedText}
                  </span>
                )}
              </div>
              {blank.explanation && (
                <p className="text-[11px] text-slate-700 leading-relaxed pl-5">
                  {blank.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface Props {
  session: StudySession;
  cardCollection: Record<string, CardOwnedRecord>;
  questionFontSize: QuestionFontSize;
  onChangeFontSize: (size: QuestionFontSize) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onRecordAttempt: (attempt: AttemptRecord) => void;
  onAwardCard: (cardId: string) => void;
  onOpenCards?: () => void;
  onSaveDailyDraft?: (draft: DailyJournalDraft | null) => void;
  existingStudyDraft?: StudySessionDraft | null;
  onSaveStudyDraft?: (draft: StudySessionDraft | null) => void;
  onRegisterExitGuard?: (fn: ((proceed: () => void) => void) | null) => void;
  onStartNewDaily?: (excludeIds?: string[]) => void;
  quickCorrectCount?: number;
  onResetQuickCounter?: () => void;
  onStartQuick?: (excludeIds?: string[]) => void;
  exitLabel?: string;
  onExit: () => void;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc: () => void;
}

export const StudyRunnerView: React.FC<Props> = ({
  session,
  cardCollection,
  questionFontSize,
  onChangeFontSize,
  soundEnabled = true,
  onToggleSound,
  onRecordAttempt,
  onAwardCard,
  onOpenCards,
  onSaveDailyDraft,
  existingStudyDraft,
  onSaveStudyDraft,
  onRegisterExitGuard,
  onStartNewDaily,
  quickCorrectCount = 0,
  onResetQuickCounter,
  onStartQuick,
  exitLabel,
  onExit,
  onFocusAmount,
  onOpenCalc,
}) => {
  const isDaily = session.mode === 'today';
  const isQuick = session.mode === 'quick';
  const isTargeted = session.sessionKey.startsWith('targeted-');
  const draft = isDaily ? session.initialDraft : null;
  const sDraft = !isDaily ? session.initialStudyDraft : null;
  const [index, setIndex] = useState(() => {
    const startIdx = draft?.index ?? sDraft?.index ?? 0;
    return Math.min(Math.max(0, startIdx), Math.max(0, session.queue.length - 1));
  });
  const [journalAnswers, setJournalAnswers] = useState<Record<string, JournalUserAnswer>>(
    () => draft?.journalAnswers ?? sDraft?.journalAnswers ?? {}
  );
  const [tableAnswers, setTableAnswers] = useState<Record<string, TableUserAnswer>>(
    () => sDraft?.tableAnswers ?? {}
  );
  const [gradedMap, setGradedMap] = useState<Record<string, boolean>>(
    () => draft?.gradedMap ?? sDraft?.gradedMap ?? {}
  );
  const [showDetail, setShowDetail] = useState(false);
  const [showGacha, setShowGacha] = useState(false);
  const [awardedCardId, setAwardedCardId] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [blankWarning, setBlankWarning] = useState<string[] | null>(null);
  const pendingExitActionRef = useRef<(() => void) | null>(null);
  const [expandedReviewMap, setExpandedReviewMap] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<
    { id: string; isCorrect: boolean; earned: number; max: number }[]
  >(() => draft?.results ?? sDraft?.results ?? []);

  const persistDailyProgress = (
    nextIndex: number,
    nextAnswers: Record<string, JournalUserAnswer>,
    nextGradedMap: Record<string, boolean>,
    nextResults: { id: string; isCorrect: boolean; earned: number; max: number }[]
  ) => {
    if (session.mode !== 'today' || !onSaveDailyDraft || !draft) return;
    onSaveDailyDraft({
      sessionKey: draft.sessionKey,
      dateKey: draft.dateKey,
      title: session.title,
      queue: session.queue.map((q) => ({ section: 'q1' as const, id: q.id })),
      index: nextIndex,
      journalAnswers: nextAnswers,
      gradedMap: nextGradedMap,
      results: nextResults,
      updatedAt: Date.now(),
    });
  };

  const item = session.queue[index];
  const questionStartRef = useRef<number>(Date.now());
  const pendingQuickCardRef = useRef<boolean>(false);

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [session.sessionKey, index, item?.id]);

  const hasNonDailyProgress = useMemo(() => {
    if (isDaily || finished) return false;
    if (index > 0) return true;
    if (Object.values(gradedMap).some(Boolean)) return true;
    const hasJournalInput = Object.values(journalAnswers).some(
      (a) =>
        a.debit.some((l) => l.account.trim() !== '' || l.amount.trim() !== '') ||
        a.credit.some((l) => l.account.trim() !== '' || l.amount.trim() !== '')
    );
    if (hasJournalInput) return true;
    return Object.values(tableAnswers).some((t) =>
      Object.values(t.blanks).some((v) => v.trim() !== '')
    );
  }, [isDaily, finished, index, gradedMap, journalAnswers, tableAnswers]);

  const exitGuardRef = useRef<(proceed: () => void) => void>(() => {});
  exitGuardRef.current = (proceed: () => void) => {
    if (isDaily || finished || !hasNonDailyProgress || !onSaveStudyDraft) {
      proceed();
      return;
    }
    pendingExitActionRef.current = proceed;
    setShowSavePrompt(true);
  };

  useEffect(() => {
    if (!onRegisterExitGuard) return;
    if (isDaily || finished) {
      onRegisterExitGuard(null);
      return;
    }
    onRegisterExitGuard((proceed) => exitGuardRef.current(proceed));
    return () => onRegisterExitGuard(null);
  }, [onRegisterExitGuard, isDaily, finished]);

  const handleConfirmSaveAndExit = () => {
    if (!isDaily && session.mode !== 'today' && onSaveStudyDraft) {
      onSaveStudyDraft({
        sessionKey: session.sessionKey,
        title: session.title,
        mode: session.mode,
        queue: session.queue,
        index,
        journalAnswers,
        tableAnswers,
        gradedMap,
        results,
        updatedAt: Date.now(),
      });
    }
    setShowSavePrompt(false);
    const proceed = pendingExitActionRef.current;
    pendingExitActionRef.current = null;
    if (proceed) proceed();
    else onExit();
  };

  const handleDiscardAndExit = () => {
    setShowSavePrompt(false);
    const proceed = pendingExitActionRef.current;
    pendingExitActionRef.current = null;
    if (proceed) proceed();
    else onExit();
  };

  const handleCancelExit = () => {
    setShowSavePrompt(false);
    pendingExitActionRef.current = null;
  };

  const currentJournal: JournalQuestion | undefined = useMemo(
    () => (item?.section === 'q1' ? resolveJournalQuestion(item.id) : undefined),
    [item]
  );
  const currentTable: TableUnit | undefined = useMemo(
    () =>
      item && item.section !== 'q1' ? resolveTableUnit(item.id) : undefined,
    [item]
  );

  if (showGacha) {
    const correctCount = results.filter((r) => r.isCorrect).length;
    return (
      <CardGachaOverlay
        correctCount={correctCount}
        totalQuestions={results.length || session.queue.length}
        cardCollection={cardCollection}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        badgeText={
          isTargeted
            ? '全問正解ボーナスカード'
            : isQuick
            ? 'サクッと一題 ボーナスカード'
            : undefined
        }
        onAcceptCard={(cardId) => {
          onAwardCard(cardId);
          if (isQuick) {
            pendingQuickCardRef.current = false;
            onResetQuickCounter?.();
          }
          setAwardedCardId(cardId);
          setShowGacha(false);
          setFinished(true);
        }}
      />
    );
  }

  if (finished || !item) {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const rate = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;
    const finishedIds = session.queue.map((q) => q.id);
    const awardedCard = awardedCardId ? CARD_MAP[awardedCardId] : undefined;

    const formatSideLines = (lines: { account: string; amount: string | number }[]) => {
      const nonEmpty = lines.filter(
        (l) => l.account.trim() !== '' || String(l.amount).trim() !== ''
      );
      if (nonEmpty.length === 0) return ['（未入力）'];
      return nonEmpty.map((l) => {
        const amtText =
          typeof l.amount === 'number'
            ? `¥${formatNumber(l.amount)}`
            : l.amount.trim()
            ? `¥${formatNumber(Number(l.amount.replace(/,/g, '')) || 0)}`
            : '¥—';
        return `${l.account || '（未選択）'} ${amtText}`;
      });
    };

    const toggleReview = (reviewKey: string) => {
      setExpandedReviewMap((prev) => ({ ...prev, [reviewKey]: !prev[reviewKey] }));
    };

    return (
      <div className="max-w-2xl mx-auto space-y-4 fade-in-fast pb-6">
        {/* Result Summary Card */}
        <section
          className={`rounded-2xl border p-5 sm:p-6 text-center space-y-4 ${
            isDaily
              ? 'border-teal-200 bg-gradient-to-b from-teal-50/90 to-white'
              : isQuick
              ? 'border-blue-200 bg-gradient-to-b from-blue-50/90 to-white'
              : 'border-slate-200 bg-white'
          }`}
        >
          <p
            className={`text-xs font-medium ${
              isDaily ? 'text-teal-800' : isQuick ? 'text-blue-800' : 'text-slate-500'
            }`}
          >
            {session.title}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            {isDaily
              ? '今日の仕訳5題 クリア！'
              : isQuick
              ? correctCount === results.length
                ? 'ナイス正解！'
                : 'サクッと一題 完了'
              : 'セッション完了'}
          </h2>
          <div className="py-2.5 border-y border-slate-200/70">
            <span
              className={`font-mono tabular-nums text-5xl font-bold ${
                isDaily ? 'text-[#0F766E]' : 'text-[#1E3A8A]'
              }`}
            >
              {correctCount}
            </span>
            <span className="text-base sm:text-lg text-slate-500 ml-1.5">
              / {results.length} 正解（{rate}%）
            </span>
          </div>
          {(isDaily || isQuick || isTargeted) && awardedCard && onOpenCards && (
            <button
              type="button"
              onClick={onOpenCards}
              className="w-full rounded-xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-100/70 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                  {awardedCard.emoji}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-amber-800">獲得したカード</p>
                  <p className="text-sm font-bold text-slate-900 truncate">{awardedCard.name}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-amber-900 shrink-0">
                Collection →
              </span>
            </button>
          )}
          {isDaily && !awardedCard && correctCount < 3 && (
            <p className="text-xs font-medium text-teal-800 bg-teal-50/80 border border-teal-200/70 rounded-xl px-3 py-2">
              5問中3問以上正解すると、カードが1枚獲得できます。
            </p>
          )}
          <p className="text-xs text-slate-600 leading-relaxed">
            {isQuick
              ? '誤答した問題は自動で復習キューに登録されます。下で解答と解説を確認できます。'
              : '誤答した問題は自動で復習キュー（翌日再出題）に登録されました。下で各問題と解答を振り返れます。'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {isDaily && onStartNewDaily && (
              <button
                type="button"
                onClick={() => onStartNewDaily(finishedIds)}
                className="w-full min-h-[48px] rounded-xl bg-[#0F766E] text-white font-semibold text-sm hover:bg-teal-800 active:scale-[0.98] transition-all"
              >
                別の新しく5題を解く
              </button>
            )}
            {isQuick && onStartQuick && (
              <button
                type="button"
                onClick={() => onStartQuick(finishedIds)}
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A8A] text-white font-semibold text-sm hover:bg-blue-900 active:scale-[0.98] transition-all"
              >
                もう1題解く
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className={`w-full min-h-[48px] rounded-xl font-semibold text-sm transition-all ${
                (isDaily && onStartNewDaily) || (isQuick && onStartQuick)
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'bg-[#1E3A8A] text-white hover:bg-blue-900 sm:col-span-2'
              }`}
            >
              {exitLabel ?? 'ホームへ戻る'}
            </button>
          </div>
        </section>

        {/* Full Question-by-Question Review List */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 px-1">
            出題された問題の振り返り（全{session.queue.length}問）
          </h3>
          <div className="space-y-2.5">
            {session.queue.map((qItem, qIdx) => {
              const reviewKey = `${qIdx}-${qItem.id}`;
              const res = results[qIdx];
              const qJournal =
                qItem.section === 'q1' ? resolveJournalQuestion(qItem.id) : undefined;
              const qTable =
                qItem.section !== 'q1' ? resolveTableUnit(qItem.id) : undefined;
              const meta = qJournal ?? qTable;
              if (!meta) return null;

              const isOk = res?.isCorrect ?? false;
              const userAns = journalAnswers[reviewKey];
              const isExpanded =
                expandedReviewMap[reviewKey] !== undefined
                  ? expandedReviewMap[reviewKey]
                  : !isOk;

              return (
                <article
                  key={reviewKey}
                  className={`rounded-2xl border bg-white overflow-hidden ${
                    isOk ? 'border-emerald-200' : 'border-rose-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleReview(reviewKey)}
                    className={`w-full px-3.5 py-3 text-left flex items-start justify-between gap-2 transition-colors ${
                      isOk ? 'bg-emerald-50/50 hover:bg-emerald-50' : 'bg-rose-50/60 hover:bg-rose-50'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-mono font-semibold text-slate-600">
                          Q{qIdx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isOk ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isOk ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {isOk ? '正解' : '不正解'}
                        </span>
                        <span className="text-slate-500">
                          · {meta.topic} · {getDifficultyLabel(meta.difficulty)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-900 leading-relaxed">
                        {meta.prompt}
                      </p>
                    </div>
                    <span className="shrink-0 text-slate-500 pt-1">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="p-3.5 space-y-2.5 border-t border-slate-100 text-xs">
                      {qJournal && (
                        <div className="space-y-2">
                          {/* Correct Answer 50/50 */}
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 overflow-hidden">
                            <div className="px-2.5 py-1 bg-emerald-100/70 text-[11px] font-semibold text-emerald-950">
                              正答仕訳
                            </div>
                            <div className="grid grid-cols-2 divide-x divide-emerald-200/80 p-2 gap-2 font-mono tabular-nums text-[11px] sm:text-xs text-slate-900">
                              <div className="space-y-0.5">
                                <span className="font-sans text-[10px] text-slate-500 block">
                                  借方
                                </span>
                                {formatSideLines(qJournal.debit).map((t, i) => (
                                  <div key={i} className="leading-snug">
                                    {t}
                                  </div>
                                ))}
                              </div>
                              <div className="space-y-0.5 pl-2">
                                <span className="font-sans text-[10px] text-slate-500 block">
                                  貸方
                                </span>
                                {formatSideLines(qJournal.credit).map((t, i) => (
                                  <div key={i} className="leading-snug">
                                    {t}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* User Answer 50/50 (shown when incorrect or answered) */}
                          {!isOk && userAns && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50/40 overflow-hidden">
                              <div className="px-2.5 py-1 bg-rose-100/70 text-[11px] font-semibold text-rose-950">
                                あなたの解答
                              </div>
                              <div className="grid grid-cols-2 divide-x divide-rose-200/80 p-2 gap-2 font-mono tabular-nums text-[11px] sm:text-xs text-slate-800">
                                <div className="space-y-0.5">
                                  <span className="font-sans text-[10px] text-slate-500 block">
                                    借方
                                  </span>
                                  {formatSideLines(userAns.debit).map((t, i) => (
                                    <div key={i} className="leading-snug">
                                      {t}
                                    </div>
                                  ))}
                                </div>
                                <div className="space-y-0.5 pl-2">
                                  <span className="font-sans text-[10px] text-slate-500 block">
                                    貸方
                                  </span>
                                  {formatSideLines(userAns.credit).map((t, i) => (
                                    <div key={i} className="leading-snug">
                                      {t}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {qTable && (
                        <div className="space-y-3">
                          <TableBlankReviewList
                            unit={qTable}
                            result={gradeTableUnit(qTable, tableAnswers[reviewKey])}
                          />
                          <AdjustingEntriesTable unitId={qTable.id} />
                        </div>
                      )}

                      <p className="text-slate-800 leading-relaxed font-medium">
                        {meta.summary}
                      </p>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 leading-relaxed">
                        {meta.explanationSteps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ul>
                      {qJournal?.examTip && (
                        <p className="rounded-lg bg-teal-50/70 border border-teal-200/70 px-2.5 py-2 text-teal-950 leading-relaxed">
                          <span className="font-semibold">ポイント：</span>
                          {qJournal.examTip}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Bottom quick action to jump straight into another 5 */}
        {isDaily && onStartNewDaily && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => onStartNewDaily(finishedIds)}
              className="w-full min-h-[48px] rounded-xl bg-[#0F766E] text-white font-semibold text-sm hover:bg-teal-800 active:scale-[0.98] transition-all"
            >
              別の新しく5題を解く
            </button>
          </div>
        )}
      </div>
    );
  }

  const key = `${index}-${item.id}`;
  const isGraded = !!gradedMap[key];

  const jAns = currentJournal
    ? journalAnswers[key] ?? emptyJournalAnswer(currentJournal)
    : undefined;
  const tAns = currentTable
    ? tableAnswers[key] ?? emptyTableAnswer(currentTable)
    : undefined;

  const jResult = isGraded && currentJournal ? gradeJournalQuestion(currentJournal, jAns) : undefined;
  const tResult = isGraded && currentTable ? gradeTableUnit(currentTable, tAns) : undefined;

  const performGrade = () => {
    if (isGraded) return;
    setBlankWarning(null);
    const durationSec = Math.min(
      600,
      Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000))
    );
    let nextResults = results;
    if (currentJournal && jAns) {
      const res = gradeJournalQuestion(currentJournal, jAns);
      onRecordAttempt({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        questionId: currentJournal.id,
        section: 'q1',
        topic: currentJournal.topic,
        difficulty: currentJournal.difficulty,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        mode: session.mode,
        timestamp: Date.now(),
        durationSec,
      });
      nextResults = [
        ...results,
        { id: currentJournal.id, isCorrect: res.isCorrect, earned: res.earnedPoints, max: res.maxPoints },
      ];
      setResults(nextResults);
      if (res.isCorrect) {
        if (isQuick && quickCorrectCount + 1 >= 5) {
          pendingQuickCardRef.current = true;
        }
        playCorrectSound(soundEnabled);
      } else {
        playWrongSound(soundEnabled);
      }
    } else if (currentTable && tAns) {
      const res = gradeTableUnit(currentTable, tAns);
      const wrongBlankIds = currentTable.blanks
        .filter((b) => !res.blankResults[b.id]?.isCorrect)
        .map((b) => b.id);
      onRecordAttempt({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        questionId: currentTable.id,
        section: currentTable.section,
        topic: currentTable.topic,
        difficulty: currentTable.difficulty,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
        mode: session.mode,
        timestamp: Date.now(),
        durationSec,
        wrongBlankIds,
      });
      nextResults = [
        ...results,
        { id: currentTable.id, isCorrect: res.isCorrect, earned: res.earnedPoints, max: res.maxPoints },
      ];
      setResults(nextResults);
      if (res.isCorrect) playCorrectSound(soundEnabled);
      else playWrongSound(soundEnabled);
    }
    const nextGradedMap = { ...gradedMap, [key]: true };
    setGradedMap(nextGradedMap);
    setShowDetail(false);
    persistDailyProgress(index, journalAnswers, nextGradedMap, nextResults);
  };

  const handleGrade = () => {
    if (isGraded) return;
    if (currentJournal && jAns) {
      const issues = getJournalIncompleteIssues(jAns);
      if (issues.length > 0) {
        setBlankWarning(issues);
        return;
      }
    } else if (currentTable && tAns) {
      const emptyBlanks = currentTable.blanks.filter(
        (b) => (tAns.blanks[b.id] ?? '').trim() === ''
      );
      if (emptyBlanks.length > 0) {
        const preview = emptyBlanks
          .slice(0, 4)
          .map((b) => b.label)
          .join('・');
        const suffix = emptyBlanks.length > 4 ? ` ほか${emptyBlanks.length - 4}件` : '';
        setBlankWarning([
          `未入力の空欄が ${emptyBlanks.length} か所あります。`,
          `対象：${preview}${suffix}`,
        ]);
        return;
      }
    }
    performGrade();
  };

  const handleNext = () => {
    setShowDetail(false);
    if (index + 1 >= session.queue.length) {
      if (session.mode === 'today' && onSaveDailyDraft) {
        onSaveDailyDraft(null);
      }
      if (session.mode !== 'today' && session.initialStudyDraft && onSaveStudyDraft) {
        onSaveStudyDraft(null);
      }
      const correctCount = results.filter((r) => r.isCorrect).length;
      const shouldQuickReward =
        isQuick && (pendingQuickCardRef.current || quickCorrectCount >= 5);
      const shouldTargetedReward =
        isTargeted && results.length > 0 && correctCount === results.length;
      if (
        ((isDaily && correctCount >= 3) || shouldQuickReward || shouldTargetedReward) &&
        !awardedCardId
      ) {
        setShowGacha(true);
      } else {
        setFinished(true);
      }
    } else {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      persistDailyProgress(nextIndex, journalAnswers, gradedMap, results);
    }
  };

  if (!item || (!currentJournal && !currentTable)) {
    return (
      <div className="max-w-md mx-auto py-12 px-4 text-center space-y-4">
        <p className="text-sm font-semibold text-slate-800">
          この問題は現在利用できません（出題範囲の変更等により削除された可能性があります）。
        </p>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center justify-center min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
        >
          戻る
        </button>
      </div>
    );
  }

  const progressPct = Math.round(((index + (isGraded ? 1 : 0)) / session.queue.length) * 100);
  const currentMeta = (currentJournal ?? currentTable)!;
  const isCorrect = jResult?.isCorrect ?? tResult?.isCorrect ?? false;

  return (
    <div className="space-y-4 pb-24 fade-in-fast">
      {/* Header strip with font-size switcher */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => exitGuardRef.current(onExit)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[38px] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{session.mode === 'today' ? '保存して終了' : '終了する'}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? '効果音をオフにする' : '効果音をオンにする'}
              title={soundEnabled ? '効果音ON' : '効果音OFF'}
              className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            </button>
          )}
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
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
                className={`min-h-[30px] px-2 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  questionFontSize === opt.value
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
            {index + 1} / {session.queue.length}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className={`h-2 rounded-full overflow-hidden ${isDaily ? 'bg-teal-100' : 'bg-slate-200'}`}>
        <div
          className={`h-full rounded-full transition-all ${isDaily ? 'bg-[#0F766E]' : 'bg-[#1E3A8A]'}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Question Card */}
      <article
        className={`rounded-2xl border p-3 sm:p-5 space-y-3.5 ${
          isDaily
            ? 'border-teal-200/90 bg-gradient-to-b from-teal-50/50 via-white to-white'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="space-y-1.5">
          <p className="text-[11px] text-slate-500">
            {getSectionLabel(currentMeta.section)} · {currentMeta.topic} ·{' '}
            {getDifficultyLabel(currentMeta.difficulty)}
          </p>
          {currentTable && (
            <h2
              className={`font-bold text-slate-900 ${
                questionFontSize === 'sm'
                  ? 'text-sm sm:text-base'
                  : questionFontSize === 'lg'
                  ? 'text-lg sm:text-xl'
                  : 'text-base sm:text-lg'
              }`}
            >
              {currentTable.title}
            </h2>
          )}
          <p className={`${PROMPT_FONT_CLASS[questionFontSize]} text-slate-900`}>
            {currentMeta.prompt}
          </p>
        </div>

        {/* Editor */}
        {currentJournal && jAns && (
          <>
            <JournalEditor
              question={currentJournal}
              answer={jAns}
              onChange={(next) => {
                const nextAnswers = { ...journalAnswers, [key]: next };
                setJournalAnswers(nextAnswers);
                persistDailyProgress(index, nextAnswers, gradedMap, results);
              }}
              mode="study"
              graded={isGraded}
              fontSize={questionFontSize}
              onFocusAmount={onFocusAmount}
              onOpenCalc={onOpenCalc}
            />
            {!isGraded && <JournalMemoPad key={`memo-${key}`} />}
          </>
        )}

        {currentTable && tAns && (
          <>
            <TableUnitView
              unit={currentTable}
              answer={tAns}
              onChange={(next) => setTableAnswers((p) => ({ ...p, [key]: next }))}
              mode="study"
              graded={isGraded}
              fontSize={questionFontSize}
              blankResults={tResult?.blankResults}
              onFocusAmount={onFocusAmount}
              onOpenCalc={onOpenCalc}
            />
            {!isGraded && <JournalMemoPad key={`memo-table-${key}`} />}
          </>
        )}

        {/* Concise Result + Expandable Detailed Explanation */}
        {isGraded && (
          <div
            className={`rounded-2xl p-4 space-y-3 border ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>正解</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-700" />
                    <span>不正解（復習対象に登録）</span>
                  </>
                )}
              </div>
              {currentTable && tResult && currentTable.blanks.length > 1 && (
                <span className="text-xs font-mono tabular-nums font-semibold">
                  {tResult.earnedPoints} / {tResult.maxPoints}点
                </span>
              )}
            </div>

            <p className={`${BODY_FONT_CLASS[questionFontSize]}`}>{currentMeta.summary}</p>

            {/* Show exact correct journal entry on error */}
            {currentJournal && !isCorrect && (
              <div className="rounded-xl bg-white/80 p-3 text-xs space-y-1 border border-rose-200/70">
                <p className="font-semibold text-slate-800">正答仕訳</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono tabular-nums text-slate-900">
                  <div>
                    <span className="font-sans text-[11px] text-slate-500 block">借方</span>
                    {currentJournal.debit.map((l, i) => (
                      <div key={i}>
                        {l.account} ¥{formatNumber(l.amount)}
                      </div>
                    ))}
                  </div>
                  <div>
                    <span className="font-sans text-[11px] text-slate-500 block">貸方</span>
                    {currentJournal.credit.map((l, i) => (
                      <div key={i}>
                        {l.account} ¥{formatNumber(l.amount)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Show all blank-by-blank results & explanations immediately for Q2/Q3 */}
            {currentTable && tResult && (
              <div className="pt-1">
                <TableBlankReviewList unit={currentTable} result={tResult} />
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowDetail((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 min-h-[32px]"
            >
              {showDetail ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  <span>詳細解説を閉じる</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>
                    {currentTable
                      ? '決算整理仕訳・全体の計算過程を見る'
                      : '詳細解説・計算過程を見る'}
                  </span>
                </>
              )}
            </button>

            {showDetail && (
              <div className="pt-2 border-t border-current/15 space-y-2.5 text-xs leading-relaxed">
                {currentTable && <AdjustingEntriesTable unitId={currentTable.id} />}
                <ul className="space-y-1.5 list-disc list-inside">
                  {currentMeta.explanationSteps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ul>
                {currentJournal?.examTip && (
                  <p className="rounded-xl bg-white/80 border border-current/15 px-3 py-2 text-slate-800">
                    <span className="font-semibold text-[#1E3A8A]">過去問攻略ポイント：</span>
                    {currentJournal.examTip}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </article>

      {/* Bottom sticky primary action bar (flush above compact footer nav) */}
      <div className="fixed bottom-[52px] left-0 right-0 z-30 bg-[#F6F8FB]/95 backdrop-blur-md border-t border-slate-200 px-3 py-2">
        <div className="max-w-5xl mx-auto flex items-center justify-end gap-2">
          {!isGraded ? (
            <button
              type="button"
              onClick={handleGrade}
              className={`w-full sm:w-auto sm:min-w-[180px] min-h-[44px] rounded-xl text-white font-semibold text-sm active:scale-[0.98] transition-all ${
                isDaily
                  ? 'bg-[#0F766E] hover:bg-teal-800'
                  : 'bg-[#1E3A8A] hover:bg-blue-900'
              }`}
            >
              {currentTable && currentTable.blanks.length > 1
                ? 'まとめて採点する'
                : '採点する'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="w-full sm:w-auto sm:min-w-[180px] min-h-[42px] rounded-xl bg-slate-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-slate-800 active:scale-[0.98] transition-all"
            >
              <span>{index + 1 >= session.queue.length ? '結果を見る' : '次の問題へ'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Blank / Incomplete Fields Warning Modal */}
      {blankWarning && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-3 sm:p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="blank-warning-dialog-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-amber-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5 min-w-0">
                <h2
                  id="blank-warning-dialog-title"
                  className="text-base font-bold text-slate-900"
                >
                  未入力の項目があります
                </h2>
                <ul className="text-xs text-slate-700 space-y-1 leading-relaxed">
                  {blankWarning.map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-500">
                  このまま採点すると、未入力の部分は不正解になります。
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setBlankWarning(null)}
                className="w-full min-h-[44px] rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
              >
                戻って入力する
              </button>
              <button
                type="button"
                onClick={performGrade}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                このまま採点する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Save Progress Modal (non-daily modes only) */}
      {showSavePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-draft-dialog-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h2
                id="save-draft-dialog-title"
                className="text-base font-bold text-slate-900"
              >
                進捗を保存しますか？
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                「{session.title}」の入力・解答状況（{results.length}/{session.queue.length}問 完了）を保存すると、あとから続きを再開できます。
              </p>
              {existingStudyDraft && existingStudyDraft.sessionKey !== session.sessionKey && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  ※保存中の「{existingStudyDraft.title}」は上書きされます。
                </p>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleConfirmSaveAndExit}
                className="w-full min-h-[44px] rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
              >
                保存して終了
              </button>
              <button
                type="button"
                onClick={handleDiscardAndExit}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                保存せずに終了
              </button>
              <button
                type="button"
                onClick={handleCancelExit}
                className="w-full min-h-[38px] rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
              >
                学習を続ける
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
