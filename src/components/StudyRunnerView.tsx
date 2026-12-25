import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  XCircle,
} from 'lucide-react';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { ALL_TABLE_UNITS } from '../data/tableUnits';
import type {
  AttemptRecord,
  JournalQuestion,
  JournalUserAnswer,
  SectionType,
  TableUnit,
  TableUserAnswer,
} from '../types';
import {
  emptyJournalAnswer,
  emptyTableAnswer,
  formatNumber,
  gradeJournalQuestion,
  gradeTableUnit,
} from '../utils/scoring';
import { getDifficultyLabel, getSectionLabel } from '../utils/studyEngine';
import { JournalEditor } from './JournalEditor';
import { TableUnitView } from './TableUnitView';

export interface StudySession {
  title: string;
  mode: 'today' | 'topic' | 'review';
  queue: { section: SectionType; id: string }[];
}

interface Props {
  session: StudySession;
  onRecordAttempt: (attempt: AttemptRecord) => void;
  onExit: () => void;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc: () => void;
}

export const StudyRunnerView: React.FC<Props> = ({
  session,
  onRecordAttempt,
  onExit,
  onFocusAmount,
  onOpenCalc,
}) => {
  const [index, setIndex] = useState(0);
  const [journalAnswers, setJournalAnswers] = useState<Record<string, JournalUserAnswer>>({});
  const [tableAnswers, setTableAnswers] = useState<Record<string, TableUserAnswer>>({});
  const [gradedMap, setGradedMap] = useState<Record<string, boolean>>({});
  const [showDetail, setShowDetail] = useState(false);
  const [finished, setFinished] = useState(false);
  const [results, setResults] = useState<{ id: string; isCorrect: boolean; earned: number; max: number }[]>([]);

  const item = session.queue[index];

  const currentJournal: JournalQuestion | undefined = useMemo(
    () => (item?.section === 'q1' ? JOURNAL_QUESTIONS.find((q) => q.id === item.id) : undefined),
    [item]
  );
  const currentTable: TableUnit | undefined = useMemo(
    () =>
      item && item.section !== 'q1'
        ? ALL_TABLE_UNITS.find((u) => u.id === item.id)
        : undefined,
    [item]
  );

  if (finished || !item) {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const rate = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;
    return (
      <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-5 fade-in-fast">
        <p className="text-xs text-slate-500">{session.title}</p>
        <h2 className="text-2xl font-bold text-slate-900">セッション完了</h2>
        <div className="py-3 border-y border-slate-100">
          <span className="font-mono tabular-nums text-5xl font-bold text-[#1E3A8A]">
            {correctCount}
          </span>
          <span className="text-lg text-slate-500 ml-1">/ {results.length} 正解（{rate}%）</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          誤答した問題は自動的に復習キュー（翌日再出題）に登録されました。履歴画面でいつでも確認・再挑戦できます。
        </p>
        <button
          type="button"
          onClick={onExit}
          className="w-full min-h-[48px] rounded-xl bg-[#1E3A8A] text-white font-semibold text-sm hover:bg-blue-900"
        >
          ホームへ戻る
        </button>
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

  const handleGrade = () => {
    if (isGraded) return;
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
      });
      setResults((p) => [
        ...p,
        { id: currentJournal.id, isCorrect: res.isCorrect, earned: res.earnedPoints, max: res.maxPoints },
      ]);
    } else if (currentTable && tAns) {
      const res = gradeTableUnit(currentTable, tAns);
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
      });
      setResults((p) => [
        ...p,
        { id: currentTable.id, isCorrect: res.isCorrect, earned: res.earnedPoints, max: res.maxPoints },
      ]);
    }
    setGradedMap((m) => ({ ...m, [key]: true }));
    setShowDetail(false);
  };

  const handleNext = () => {
    setShowDetail(false);
    if (index + 1 >= session.queue.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const progressPct = Math.round(((index + (isGraded ? 1 : 0)) / session.queue.length) * 100);
  const currentMeta = currentJournal ?? currentTable!;
  const isCorrect = jResult?.isCorrect ?? tResult?.isCorrect ?? false;

  return (
    <div className="space-y-4 pb-24 fade-in-fast">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[38px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>終了する</span>
        </button>
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          {index + 1} / {session.queue.length}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full bg-[#1E3A8A] rounded-full transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Question Card */}
      <article className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 space-y-3.5">
        <div className="space-y-1.5">
          <p className="text-[11px] text-slate-500">
            {getSectionLabel(currentMeta.section)} · {currentMeta.topic} ·{' '}
            {getDifficultyLabel(currentMeta.difficulty)}
          </p>
          {currentTable && (
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {currentTable.title}
            </h2>
          )}
          <p className="text-[13px] sm:text-base text-slate-900 leading-relaxed">
            {currentMeta.prompt}
          </p>
        </div>

        {/* Editor */}
        {currentJournal && jAns && (
          <JournalEditor
            question={currentJournal}
            answer={jAns}
            onChange={(next) => setJournalAnswers((p) => ({ ...p, [key]: next }))}
            mode="study"
            graded={isGraded}
            onFocusAmount={onFocusAmount}
            onOpenCalc={onOpenCalc}
          />
        )}

        {currentTable && tAns && (
          <TableUnitView
            unit={currentTable}
            answer={tAns}
            onChange={(next) => setTableAnswers((p) => ({ ...p, [key]: next }))}
            mode="study"
            graded={isGraded}
            blankResults={tResult?.blankResults}
            onFocusAmount={onFocusAmount}
            onOpenCalc={onOpenCalc}
          />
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

            <p className="text-xs sm:text-sm leading-relaxed">{currentMeta.summary}</p>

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
                  <span>詳細解説・計算過程を見る</span>
                </>
              )}
            </button>

            {showDetail && (
              <div className="pt-2 border-t border-current/15 space-y-2.5 text-xs leading-relaxed">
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
              className="w-full sm:w-auto sm:min-w-[180px] min-h-[42px] rounded-xl bg-[#1E3A8A] text-white font-semibold text-sm hover:bg-blue-900 active:scale-[0.98] transition-all"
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
    </div>
  );
};
