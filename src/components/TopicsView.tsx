import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { Q2_FULL_SETS, Q2_MINI_QUESTIONS, Q3_FULL_SETS, Q3_MINI_QUESTIONS } from '../data/tableUnits';
import type { AttemptRecord, Difficulty, SectionType } from '../types';
import { getDifficultyLabel } from '../utils/studyEngine';

interface Props {
  attempts: AttemptRecord[];
  onStartQueue: (
    title: string,
    mode: 'topic',
    queue: { section: SectionType; id: string }[]
  ) => void;
}

export const TopicsView: React.FC<Props> = ({ attempts, onStartQueue }) => {
  const [activeTab, setActiveTab] = useState<SectionType>('q1');

  const q1Topics = Array.from(new Set(JOURNAL_QUESTIONS.map((q) => q.topic)));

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
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">難易度別に解く</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['basic', 'standard', 'advanced'] as Difficulty[]).map(renderDifficultyButton)}
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">論点別に解く</h2>
            <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
              {q1Topics.map((topic) => {
                const qs = JOURNAL_QUESTIONS.filter((q) => q.topic === topic);
                const rate = statsForIds(qs.map((q) => q.id));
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
                        {qs.length}問 · {rate !== null ? `正答率 ${rate}%` : '未解答'}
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
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">大問セット（各25点・表全体/空欄切替）</h2>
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
                      {getDifficultyLabel(unit.difficulty)} · 空欄 {unit.blanks.length}か所 · 25点配点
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
              {Q2_MINI_QUESTIONS.map((u) => (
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
                      {u.topic} · {getDifficultyLabel(u.difficulty)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'q3' && (
        <div className="space-y-5">
          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-800">大問セット（各30点・精算表/財務諸表）</h2>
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
                      {getDifficultyLabel(unit.difficulty)} · 空欄 {unit.blanks.length}か所 · 30点配点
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
              {Q3_MINI_QUESTIONS.map((u) => (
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
                      {u.topic} · {getDifficultyLabel(u.difficulty)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
