import React, { useState } from 'react';
import { ChevronRight, Shuffle } from 'lucide-react';
import {
  buildRandomDynamicQueue,
  DYNAMIC_JOURNAL_TEMPLATES,
  isDynamicQuestionId,
} from '../data/dynamicJournalTemplates';
import { JOURNAL_QUESTIONS, normalizeQ1Topic, Q1_TOPIC_ORDER } from '../data/journalQuestions';
import {
  buildDynamicTableQueue,
  DYNAMIC_TABLE_TEMPLATES,
} from '../data/dynamicTableTemplates';
import { Q2_FULL_SETS, Q2_MINI_QUESTIONS, Q3_FULL_SETS, Q3_MINI_QUESTIONS } from '../data/tableUnits';
import type { AttemptRecord, Difficulty, ScoringScheme, SectionType } from '../types';
import type { StudySessionDraft } from '../utils/db';
import { getScoringSchemeWeights } from '../utils/scoringScheme';
import { getDifficultyLabel } from '../utils/studyEngine';

interface Props {
  attempts: AttemptRecord[];
  scoringScheme?: ScoringScheme;
  studyDraft?: StudySessionDraft | null;
  onResumeStudyDraft?: () => void;
  onDiscardStudyDraft?: () => void;
  onStartQueue: (
    title: string,
    mode: 'topic',
    queue: { section: SectionType; id: string }[]
  ) => void;
}

export const TopicsView: React.FC<Props> = ({
  attempts,
  scoringScheme,
  studyDraft,
  onResumeStudyDraft,
  onDiscardStudyDraft,
  onStartQueue,
}) => {
  const [activeTab, setActiveTab] = useState<SectionType>('q1');
  const weights = getScoringSchemeWeights(scoringScheme);

  const rawTopics = Array.from(new Set(JOURNAL_QUESTIONS.map((q) => q.topic)));
  const q1Topics = rawTopics.sort((a, b) => {
    const ia = Q1_TOPIC_ORDER.indexOf(a as (typeof Q1_TOPIC_ORDER)[number]);
    const ib = Q1_TOPIC_ORDER.indexOf(b as (typeof Q1_TOPIC_ORDER)[number]);
    if (ia === -1 && ib === -1) return a.localeCompare(b, 'ja');
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const statsForTopic = (topic: string, ids: string[]) => {
    const idSet = new Set(ids);
    const matching = attempts.filter(
      (a) =>
        idSet.has(a.questionId) ||
        (isDynamicQuestionId(a.questionId) && normalizeQ1Topic(a.topic) === topic)
    );
    if (matching.length === 0) return null;
    const correct = matching.filter((a) => a.isCorrect).length;
    return Math.round((correct / matching.length) * 100);
  };

  const statsForIds = (ids: string[]) => {
    const idSet = new Set(ids);
    const matching = attempts.filter((a) => idSet.has(a.questionId));
    if (matching.length === 0) return null;
    const correct = matching.filter((a) => a.isCorrect).length;
    return Math.round((correct / matching.length) * 100);
  };

  const renderDifficultyButton = (diff: Difficulty) => {
    const qs = JOURNAL_QUESTIONS.filter((q) => q.difficulty === diff);
    const rate = statsForIds(qs.map((q) => q.id));
    return (
      <button
        key={diff}
        type="button"
        onClick={() =>
          onStartQueue(
            `第1問 仕訳（${getDifficultyLabel(diff)}）`,
            'topic',
            qs.map((q) => ({ section: 'q1' as const, id: q.id }))
          )
        }
        className="text-left rounded-xl border border-slate-200 bg-white px-4 py-3.5 hover:border-blue-400 transition-colors flex items-center justify-between"
      >
        <div>
          <p className="text-sm font-semibold text-slate-900">{getDifficultyLabel(diff)}レベル</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {qs.length}問 {rate !== null ? `· 正答率 ${rate}%` : '· 未演習'}
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
      </button>
    );
  };

  return (
    <div className="space-y-5 fade-in-fast">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">分野別トレーニング</h1>
        <p className="text-xs text-slate-500 mt-1">
          苦手論点や本番形式の大問セットを集中演習できます。
        </p>
      </div>

      {studyDraft && onResumeStudyDraft && (
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 text-sm text-slate-900">
            <p className="font-medium truncate">途中保存：{studyDraft.title}</p>
            <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
              {studyDraft.results.length}/{studyDraft.queue.length}問 完了 · {studyDraft.index + 1}問目から再開
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onDiscardStudyDraft && (
              <button
                type="button"
                onClick={onDiscardStudyDraft}
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-slate-600 text-xs font-medium whitespace-nowrap hover:bg-slate-50"
              >
                破棄
              </button>
            )}
            <button
              type="button"
              onClick={onResumeStudyDraft}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold whitespace-nowrap hover:bg-teal-800"
            >
              続きから再開
            </button>
          </div>
        </div>
      )}

      {/* Section segmented tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-full sm:w-auto">
        {[
          { id: 'q1' as const, label: `第1問 仕訳 (${JOURNAL_QUESTIONS.length}問)` },
          { id: 'q2' as const, label: '第2問 帳簿' },
          { id: 'q3' as const, label: '第3問 決算' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`flex-1 sm:flex-initial px-4 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'q1' && (
        <div className="space-y-5">
          {/* Infinite dynamic calculation drill */}
          <button
            type="button"
            onClick={() =>
              onStartQueue(
                '数値ランダム計算特訓（10問）',
                'topic',
                buildRandomDynamicQueue(10)
              )
            }
            className="w-full text-left rounded-2xl border-2 border-teal-300 bg-teal-50/80 px-4 py-3.5 hover:bg-teal-100/70 hover:border-[#0F766E] transition-all flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0F766E] text-white shrink-0">
                <Shuffle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-teal-950">ランダム数値チャレンジ</p>
                <p className="text-xs text-teal-900/80 mt-0.5">
                  全{DYNAMIC_JOURNAL_TEMPLATES.length}種の計算問題 · 金額・月数・利率が毎回変動
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#0F766E] shrink-0" />
          </button>

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">難易度別に解く</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['basic', 'standard', 'advanced'] as Difficulty[]).map(renderDifficultyButton)}
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              論点別に解く（全{q1Topics.length}分野）
            </h2>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {q1Topics.map((topic) => {
                const qs = JOURNAL_QUESTIONS.filter((q) => q.topic === topic);
                const dynCount = DYNAMIC_JOURNAL_TEMPLATES.filter((t) => t.topic === topic).length;
                const rate = statsForTopic(
                  topic,
                  qs.map((q) => q.id)
                );
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() =>
                      onStartQueue(
                        `仕訳：${topic}`,
                        'topic',
                        qs.map((q) => ({ section: 'q1' as const, id: q.id }))
                      )
                    }
                    className="w-full px-4 py-3.5 text-left hover:bg-slate-50 transition-colors flex items-center justify-between min-h-[56px]"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{topic}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {qs.length}問{dynCount > 0 ? `＋数値変動${dynCount}種` : ''} ·{' '}
                        {rate !== null ? `正答率 ${rate}%` : '未解答'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'q2' && (
        <div className="space-y-5">
          {/* Dynamic Q2 calculation drill */}
          <button
            type="button"
            onClick={() =>
              onStartQueue(
                '第2問 数値変動チャレンジ（6問）',
                'topic',
                buildDynamicTableQueue('q2', 6)
              )
            }
            className="w-full text-left rounded-2xl border-2 border-teal-300 bg-teal-50/80 px-4 py-3.5 hover:bg-teal-100/70 hover:border-[#0F766E] transition-all flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0F766E] text-white shrink-0">
                <Shuffle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-teal-950">ランダム数値チャレンジ</p>
                <p className="text-xs text-teal-900/80 mt-0.5">
                  全{DYNAMIC_TABLE_TEMPLATES.filter((t) => t.section === 'q2').length}種（有高帳・小口現金・当座借越・売却・配当）
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#0F766E] shrink-0" />
          </button>

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              大問セット（各{weights.q2}点・表全体/空欄切替）
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Q2_FULL_SETS.map((unit) => {
                const rate = statsForIds([unit.id]);
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() =>
                      onStartQueue(unit.title, 'topic', [{ section: 'q2', id: unit.id }])
                    }
                    className="text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-blue-400 transition-colors flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{unit.title}</p>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    </div>
                    <p className="text-xs text-slate-500">
                      {getDifficultyLabel(unit.difficulty)} · 空欄 {unit.blanks.length}か所 · {weights.q2}点配点
                      {rate !== null ? ` · 正答率 ${rate}%` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">帳簿系ミニ小問（1問1答）</h2>
              <button
                type="button"
                onClick={() =>
                  onStartQueue(
                    '第2問 帳簿ミニ小問',
                    'topic',
                    Q2_MINI_QUESTIONS.map((u) => ({ section: 'q2' as const, id: u.id }))
                  )
                }
                className="text-xs font-semibold text-blue-700 hover:underline min-h-[32px]"
              >
                全{Q2_MINI_QUESTIONS.length}問を続けて解く
              </button>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {Q2_MINI_QUESTIONS.map((u) => {
                const rate = statsForIds([u.id]);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      onStartQueue(u.title, 'topic', [{ section: 'q2', id: u.id }])
                    }
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-center justify-between min-h-[52px]"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{u.title}</p>
                      <p className="text-xs text-slate-500">
                        {u.topic} · {getDifficultyLabel(u.difficulty)} ·{' '}
                        {rate !== null ? `正答率 ${rate}%` : '未解答'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'q3' && (
        <div className="space-y-5">
          {/* Dynamic Q3 calculation drill */}
          <button
            type="button"
            onClick={() =>
              onStartQueue(
                '第3問 数値変動チャレンジ（6問）',
                'topic',
                buildDynamicTableQueue('q3', 6)
              )
            }
            className="w-full text-left rounded-2xl border-2 border-teal-300 bg-teal-50/80 px-4 py-3.5 hover:bg-teal-100/70 hover:border-[#0F766E] transition-all flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#0F766E] text-white shrink-0">
                <Shuffle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-teal-950">ランダム数値チャレンジ</p>
                <p className="text-xs text-teal-900/80 mt-0.5">
                  全{DYNAMIC_TABLE_TEMPLATES.filter((t) => t.section === 'q3').length}種（売上原価・貸倒繰入/戻入・償却・経過勘定・法人税）
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#0F766E] shrink-0" />
          </button>

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">
              大問セット（各{weights.q3}点・精算表/財務諸表）
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Q3_FULL_SETS.map((unit) => {
                const rate = statsForIds([unit.id]);
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() =>
                      onStartQueue(unit.title, 'topic', [{ section: 'q3', id: unit.id }])
                    }
                    className="text-left rounded-2xl border border-slate-200 bg-white p-4 hover:border-blue-400 transition-colors flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{unit.title}</p>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    </div>
                    <p className="text-xs text-slate-500">
                      {getDifficultyLabel(unit.difficulty)} · 空欄 {unit.blanks.length}か所 · {weights.q3}点配点
                      {rate !== null ? ` · 正答率 ${rate}%` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">決算整理ミニ小問（1問1答）</h2>
              <button
                type="button"
                onClick={() =>
                  onStartQueue(
                    '第3問 決算整理ミニ小問',
                    'topic',
                    Q3_MINI_QUESTIONS.map((u) => ({ section: 'q3' as const, id: u.id }))
                  )
                }
                className="text-xs font-semibold text-blue-700 hover:underline min-h-[32px]"
              >
                全{Q3_MINI_QUESTIONS.length}問を続けて解く
              </button>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {Q3_MINI_QUESTIONS.map((u) => {
                const rate = statsForIds([u.id]);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      onStartQueue(u.title, 'topic', [{ section: 'q3', id: u.id }])
                    }
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-center justify-between min-h-[52px]"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{u.title}</p>
                      <p className="text-xs text-slate-500">
                        {u.topic} · {getDifficultyLabel(u.difficulty)} ·{' '}
                        {rate !== null ? `正答率 ${rate}%` : '未解答'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
