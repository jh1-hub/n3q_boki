import React from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock,
  Layers,
  RotateCcw,
  Target,
} from 'lucide-react';
import { CARD_CATALOG, CARD_CATEGORIES } from '../data/cardCatalog';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { FIXED_MOCK_EXAMS } from '../data/mockExams';
import type {
  AppView,
  AttemptRecord,
  CardOwnedRecord,
  MockExamRecord,
  ReviewItem,
} from '../types';
import type { DailyJournalDraft } from '../utils/db';
import {
  computeLearningStreak,
  computeSectionAccuracy,
  computeWeakestQ1Topic,
  getLocalDateKey,
} from '../utils/studyEngine';
import { PWAInstallButton } from './PWAControls';

interface Props {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  cardCollection: Record<string, CardOwnedRecord>;
  hasExamDraft: boolean;
  dailyDraft: DailyJournalDraft | null;
  onStartDaily: () => void;
  onStartNewDaily: (excludeIds?: string[]) => void;
  onStartTargetedFive: () => void;
  onStartReview: () => void;
  onResumeExam: () => void;
  onOpenCards: () => void;
  onNavigate: (view: AppView) => void;
}

export const HomeView: React.FC<Props> = ({
  attempts,
  reviewQueue,
  mockExams,
  cardCollection,
  hasExamDraft,
  dailyDraft,
  onStartDaily,
  onStartNewDaily,
  onStartTargetedFive,
  onStartReview,
  onResumeExam,
  onOpenCards,
  onNavigate,
}) => {
  const now = Date.now();
  const dueCount = reviewQueue.filter((r) => r.nextReviewAt <= now).length;
  const q1Acc = computeSectionAccuracy(attempts, 'q1', 10);
  const q2Acc = computeSectionAccuracy(attempts, 'q2', 10);
  const q3Acc = computeSectionAccuracy(attempts, 'q3', 10);
  const latestExam = mockExams[0];
  const streak = computeLearningStreak(attempts, now);
  const weakTopic = computeWeakestQ1Topic(attempts);

  const todayCount = attempts.filter((a) => {
    const d = new Date(a.timestamp);
    const t = new Date();
    return (
      d.getFullYear() === t.getFullYear() &&
      d.getMonth() === t.getMonth() &&
      d.getDate() === t.getDate()
    );
  }).length;

  const dailyDoneCount = dailyDraft ? dailyDraft.results.length : 0;
  const dailyTotalCount = dailyDraft ? dailyDraft.queue.length : 5;
  const isDailyToday = dailyDraft ? dailyDraft.dateKey === getLocalDateKey() : true;

  const totalCards = CARD_CATALOG.length;
  const ownedCardsCount = CARD_CATALOG.filter(
    (c) => (cardCollection[c.id]?.count ?? 0) > 0
  ).length;
  const cardPct = totalCards > 0 ? Math.round((ownedCardsCount / totalCards) * 100) : 0;
  const cardCategoryStats = CARD_CATEGORIES.map((cat) => {
    const cardsInCat = CARD_CATALOG.filter((c) => c.category === cat.key);
    const owned = cardsInCat.filter((c) => (cardCollection[c.id]?.count ?? 0) > 0).length;
    return { ...cat, owned, total: cardsInCat.length };
  });

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-7 fade-in-fast">
      {/* Top 2 large side-by-side emoji icon tiles (□□) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4" aria-label="メインメニュー">
        {/* Left tile: 今日の仕訳5題 */}
        <button
          type="button"
          onClick={onStartDaily}
          className="group relative text-left rounded-3xl boki-daily-tile border border-teal-300/40 p-4 sm:p-5 text-white flex flex-col justify-between min-h-[168px] sm:min-h-[188px] overflow-hidden hover:brightness-105 active:scale-[0.975] transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/25 text-4xl sm:text-[42px] leading-none shadow-sm group-hover:scale-105 group-hover:-rotate-3 transition-transform select-none"
              aria-hidden="true"
            >
              📒
            </span>
            <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5 text-right">
              <span className="font-mono tabular-nums text-[11px] sm:text-xs font-bold text-teal-50/95">
                {dailyDraft
                  ? `${dailyDoneCount}/${dailyTotalCount}`
                  : streak.dailyClearedToday
                  ? '本日クリア ✓'
                  : `今日 ${todayCount}題`}
              </span>
              {streak.streakDays > 0 && (
                <span className="font-mono tabular-nums text-[10px] sm:text-[11px] font-bold text-amber-200 leading-none">
                  🔥 {streak.streakDays}日連続
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2 mt-4">
            <div>
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                今日の仕訳5題
              </h1>
              <p className="text-[11px] sm:text-xs text-teal-50/85 mt-0.5 leading-snug">
                {dailyDraft
                  ? '途中から再開できます'
                  : streak.dailyClearedToday
                  ? '大問1のみ・もう1セット挑戦可'
                  : '大問1のみ・3問正解でカード'}
              </p>
            </div>
            {/* 5-segment progress bar */}
            <div
              className="grid grid-cols-5 gap-1 pt-0.5"
              aria-hidden="true"
            >
              {Array.from({ length: dailyTotalCount }).map((_, idx) => {
                const filled = dailyDraft
                  ? idx < dailyDoneCount
                  : streak.dailyClearedToday
                  ? true
                  : false;
                return (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full transition-colors ${
                      filled ? 'bg-amber-300' : 'bg-white/25'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </button>

        {/* Right tile: Card Collection */}
        <button
          type="button"
          onClick={onOpenCards}
          className="group relative text-left rounded-3xl boki-folio-banner border border-amber-300/45 p-4 sm:p-5 text-white shadow-md flex flex-col justify-between min-h-[168px] sm:min-h-[188px] overflow-hidden hover:border-amber-300/80 active:scale-[0.975] transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-300/15 border border-amber-200/35 text-4xl sm:text-[42px] leading-none shadow-sm group-hover:scale-105 group-hover:rotate-3 transition-transform select-none"
              aria-hidden="true"
            >
              🃏
            </span>
            <span className="font-mono tabular-nums text-[11px] sm:text-xs font-bold text-amber-300 shrink-0 pt-0.5">
              {cardPct}%
            </span>
          </div>

          <div className="space-y-2 mt-4">
            <div>
              <h2 className="text-base sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                Card Collection
              </h2>
              <p className="font-mono tabular-nums text-[11px] sm:text-xs text-amber-100/90 mt-0.5 leading-snug">
                {ownedCardsCount} / {totalCards} 枚収集
              </p>
            </div>
            {/* Stacked multi-segment category progress bar */}
            <div
              className="flex h-2 w-full rounded-full bg-slate-950/70 border border-white/15 overflow-hidden gap-[1px] p-[1px]"
              role="img"
              aria-label={`コレクション状況 ${ownedCardsCount}/${totalCards}枚`}
            >
              {cardCategoryStats.map((cat) => {
                const segWidth = totalCards > 0 ? (cat.total / totalCards) * 100 : 0;
                const fillPct = cat.total > 0 ? (cat.owned / cat.total) * 100 : 0;
                return (
                  <div
                    key={cat.key}
                    className="h-full bg-white/[0.08] first:rounded-l-full last:rounded-r-full overflow-hidden"
                    style={{ width: `${segWidth}%` }}
                  >
                    <div
                      className="h-full transition-all"
                      style={{ width: `${fillPct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </button>
      </section>

      {/* Quick launcher: Weakest topic 5 (or unattempted 5) */}
      <button
        type="button"
        onClick={onStartTargetedFive}
        className={`w-full text-left rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 transition-colors active:scale-[0.995] ${
          weakTopic
            ? 'bg-amber-50 border-amber-200 hover:border-amber-400 text-amber-950'
            : 'bg-white border-slate-200 hover:border-teal-400 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              weakTopic ? 'bg-amber-200/70 text-amber-900' : 'bg-teal-50 text-[#0F766E]'
            }`}
          >
            <Target className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold truncate">
              {weakTopic ? `苦手分野5題：${weakTopic.topic}` : '未出題の仕訳5題'}
            </p>
            <p
              className={`text-[11px] truncate ${
                weakTopic ? 'text-amber-800' : 'text-slate-500'
              }`}
            >
              {weakTopic
                ? `正答率 ${weakTopic.rate}%（誤答 ${weakTopic.wrong}回）を集中練習`
                : 'まだ解いていない仕訳問題から5題を厳選'}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 ${
            weakTopic ? 'text-amber-900' : 'text-[#0F766E]'
          }`}
        >
          <span>挑戦</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </button>

      {/* Resume strip for in-progress daily 5 journal questions */}
      {dailyDraft && (
        <div className="rounded-xl border-2 border-teal-300 bg-teal-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-sm font-medium text-teal-950">
            <BookOpen className="w-4 h-4 text-[#0F766E] shrink-0" />
            <span>
              {isDailyToday ? '今日の仕訳5題' : '前回の仕訳5題'}が途中です（{dailyDoneCount}/{dailyTotalCount}問 解答済み）。
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStartNewDaily()}
              className="min-h-[38px] px-3 rounded-lg border border-teal-300 bg-white text-teal-900 text-xs font-medium whitespace-nowrap hover:bg-teal-100/60"
            >
              新しく5題
            </button>
            <button
              type="button"
              onClick={onStartDaily}
              className="min-h-[38px] px-4 rounded-lg bg-[#0F766E] text-white text-xs font-semibold whitespace-nowrap hover:bg-teal-800"
            >
              続きから再開
            </button>
          </div>
        </div>
      )}

      {/* Draft resume strip if an exam is in progress */}
      {hasExamDraft && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-blue-950">
            <Clock className="w-4 h-4 text-blue-700 shrink-0" />
            <span>中断中のCBT模擬試験があります（回答・残り時間は保持されています）。</span>
          </div>
          <button
            type="button"
            onClick={onResumeExam}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-blue-900"
          >
            再開する
          </button>
        </div>
      )}

      {/* Compact category progress bar strip for Card Collection */}
      <button
        type="button"
        onClick={onOpenCards}
        className="w-full text-left rounded-2xl border border-amber-300/35 boki-folio-banner p-3 sm:p-4 text-white shadow-sm hover:border-amber-300/70 active:scale-[0.995] transition-all space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-wide text-amber-200/95">
            カテゴリ別コレクション状況
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-amber-100/85">
            <span>{ownedCardsCount}/{totalCards}枚</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
          {cardCategoryStats.map((cat) => {
            const pct = cat.total > 0 ? Math.round((cat.owned / cat.total) * 100) : 0;
            return (
              <div
                key={cat.key}
                className="rounded-lg bg-white/[0.08] border border-white/10 px-2 py-1.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] sm:text-[11px] font-medium text-slate-100 truncate">
                    {cat.shortLabel}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] font-semibold text-amber-200/95 shrink-0">
                    {cat.owned}/{cat.total}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-950/60 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </button>

      {/* 3 Secondary Entry Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('topics')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-3.5 min-h-[124px]"
        >
          <div className="flex items-start justify-between">
            <Layers className="w-5 h-5 text-[#1E3A8A]" />
            <span className="text-xs font-mono tabular-nums text-slate-500">全3分野</span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">分野別トレーニング</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              第1問仕訳{JOURNAL_QUESTIONS.length}問 · 第2問帳簿 · 第3問決算表
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('mock-select')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-3.5 min-h-[124px]"
        >
          <div className="flex items-start justify-between">
            <ClipboardCheck className="w-5 h-5 text-[#1E3A8A]" />
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {latestExam ? `前回 ${latestExam.totalScore}点` : '60分 · 100点'}
            </span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">CBT模擬試験</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              固定{FIXED_MOCK_EXAMS.length}セット＋ランダム組立ての本番風試験
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-3.5 min-h-[124px]"
        >
          <div className="flex items-start justify-between">
            <BarChart3 className="w-5 h-5 text-[#1E3A8A]" />
            <span
              className={`text-xs font-mono tabular-nums ${
                dueCount > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
              }`}
            >
              復習 {dueCount}件
            </span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">学習履歴・復習</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              正答率推移 · 間隔復習 · JSONバックアップ
            </p>
          </div>
        </button>
      </section>

      {/* Progress summary row */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">分野別 直近10題の正答率</h3>
          {dueCount > 0 && (
            <button
              type="button"
              onClick={onStartReview}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:underline min-h-[32px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>復習対象（{dueCount}問）を解く</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: '第1問 仕訳', stat: q1Acc, max: '45点配分' },
            { label: '第2問 帳簿・勘定', stat: q2Acc, max: '25点配分' },
            { label: '第3問 決算・財務諸表', stat: q3Acc, max: '30点配分' },
          ].map((item) => (
            <div key={item.label} className="space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="font-mono tabular-nums text-slate-900 font-semibold">
                  {item.stat.rate !== null ? `${item.stat.rate}%` : '—'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    item.stat.rate === null
                      ? 'bg-slate-200'
                      : item.stat.rate >= 70
                      ? 'bg-emerald-600'
                      : 'bg-blue-600'
                  }`}
                  style={{ width: `${item.stat.rate ?? 0}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {item.max} · 累計 {item.stat.totalCount}回解答
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-500">
        <p className="leading-relaxed">
          ※独自の学習用ツールであり、日本商工会議所とは提携していません。採点方式は学習目安です。
        </p>
        <PWAInstallButton compact />
      </footer>
    </div>
  );
};
