import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { resolveJournalQuestion } from '../data/journalQuestions';
import { resolveTableUnit } from '../data/tableUnits';
import type { AttemptRecord, SectionType } from '../types';
import {
  computeHistoryDayLogs,
  getDifficultyLabel,
  getSectionLabel,
  getTodayDailyQuickWrongQueue,
} from '../utils/studyStats';

export interface QuestionPickerConfig {
  kind: 'today-wrong' | 'history-topic';
  title: string;
  subtitle: string;
  dateKey?: string;
  topic?: string;
}

interface PickerRowItem {
  section: SectionType;
  id: string;
  isCorrect: boolean;
  attemptCount?: number;
  correctCount?: number;
}

export type PickerFilterMode = 'all' | 'wrong' | 'correct';

interface Props {
  config: QuestionPickerConfig;
  attempts: AttemptRecord[];
  filter?: PickerFilterMode;
  onChangeFilter?: (next: PickerFilterMode) => void;
  onBack: () => void;
  onSelectQuestion: (item: { section: SectionType; id: string }, title: string) => void;
}

export const QuestionPickerView: React.FC<Props> = ({
  config,
  attempts,
  filter: controlledFilter,
  onChangeFilter,
  onBack,
  onSelectQuestion,
}) => {
  const [internalFilter, setInternalFilter] = useState<PickerFilterMode>('all');
  const filter = controlledFilter ?? internalFilter;
  const setFilter = onChangeFilter ?? setInternalFilter;

  const items: PickerRowItem[] = useMemo(() => {
    const raw: PickerRowItem[] =
      config.kind === 'today-wrong'
        ? getTodayDailyQuickWrongQueue(attempts).map((q) => ({
            section: q.section,
            id: q.id,
            isCorrect: false,
          }))
        : !config.dateKey || !config.topic
        ? []
        : (() => {
            const { days } = computeHistoryDayLogs(attempts, []);
            const day = days.find((d) => d.dateKey === config.dateKey);
            const tp = day?.topics.find((t) => t.topic === config.topic);
            if (!tp) return [];
            return tp.questionEntries.map((e) => ({
              section: e.section,
              id: e.id,
              isCorrect: e.lastIsCorrect,
              attemptCount: e.attemptCount,
              correctCount: e.correctCount,
            }));
          })();
    return raw.filter((entry) => {
      const qJournal =
        entry.section === 'q1' ? resolveJournalQuestion(entry.id) : undefined;
      const qTable =
        entry.section !== 'q1' ? resolveTableUnit(entry.id) : undefined;
      return Boolean(qJournal ?? qTable);
    });
  }, [config, attempts]);

  const wrongCount = items.filter((i) => !i.isCorrect).length;
  const correctCount = items.filter((i) => i.isCorrect).length;

  const visibleItems = useMemo(() => {
    if (config.kind === 'today-wrong') return items;
    if (filter === 'wrong') return items.filter((i) => !i.isCorrect);
    if (filter === 'correct') return items.filter((i) => i.isCorrect);
    return items;
  }, [config.kind, filter, items]);

  const backLabel = config.kind === 'today-wrong' ? 'ホームへ戻る' : '履歴へ戻る';

  return (
    <div className="max-w-2xl mx-auto space-y-4 fade-in-fast pb-6">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 min-h-[38px] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>
      </div>

      <section
        className={`rounded-2xl border p-4 sm:p-5 space-y-1.5 ${
          config.kind === 'today-wrong'
            ? 'border-rose-200 bg-rose-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">{config.title}</h1>
        <p className="text-xs text-slate-600 leading-relaxed">{config.subtitle}</p>
        {config.kind === 'history-topic' && items.length > 0 && (
          <div className="pt-2.5 flex flex-wrap gap-1.5" role="tablist" aria-label="正誤フィルタ">
            {(
              [
                { key: 'all', label: `すべて（${items.length}）` },
                { key: 'wrong', label: `不正解（${wrongCount}）` },
                { key: 'correct', label: `正解（${correctCount}）` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? tab.key === 'wrong'
                        ? 'bg-rose-700 text-white'
                        : tab.key === 'correct'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0F766E] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-emerald-950">
              {config.kind === 'today-wrong'
                ? '今日の間違いはすべて復習できました'
                : '該当する問題がありません'}
            </p>
            <p className="text-xs text-emerald-900/80">
              {config.kind === 'today-wrong'
                ? '過去の記録は「履歴」タブからいつでも再挑戦できます。'
                : '前の画面に戻って別のカテゴリを選択してください。'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center min-h-[42px] px-5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
          >
            {backLabel}
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">
            {filter === 'wrong' ? '不正解の問題はありません' : '正解した問題はありません'}
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="text-xs font-semibold text-[#0F766E] underline underline-offset-2"
          >
            すべての問題を表示
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleItems.map((entry, idx) => {
            const qJournal =
              entry.section === 'q1' ? resolveJournalQuestion(entry.id) : undefined;
            const qTable =
              entry.section !== 'q1' ? resolveTableUnit(entry.id) : undefined;
            const meta = qJournal ?? qTable;
            if (!meta) return null;

            const isOk = entry.isCorrect;
            const headline = qTable ? qTable.title : meta.prompt;

            return (
              <button
                key={`${entry.section}-${entry.id}-${idx}`}
                type="button"
                onClick={() =>
                  onSelectQuestion(
                    { section: entry.section, id: entry.id },
                    config.kind === 'today-wrong'
                      ? '今日の間違い復習'
                      : config.title
                  )
                }
                className={`w-full text-left rounded-2xl border bg-white p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors active:scale-[0.995] ${
                  isOk
                    ? 'border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/30'
                    : 'border-rose-200 hover:border-rose-400 hover:bg-rose-50/30'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                        isOk
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {isOk ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {isOk ? '正解' : '不正解'}
                    </span>
                    <span className="text-slate-500">
                      {getSectionLabel(entry.section)} · {meta.topic} ·{' '}
                      {getDifficultyLabel(meta.difficulty)}
                    </span>
                    {entry.attemptCount !== undefined && entry.attemptCount > 1 && (
                      <span className="font-mono tabular-nums text-slate-500">
                        （{entry.attemptCount}回解答・正解{entry.correctCount ?? 0}）
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-slate-900 line-clamp-2 leading-relaxed">
                    {headline}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                    isOk ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  <span>{config.kind === 'today-wrong' ? '復習' : '解く'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
