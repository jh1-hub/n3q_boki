import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Clock,
  Layers,
  RotateCcw,
  Target,
} from 'lucide-react';
import { CARD_CATALOG, CARD_CATEGORIES } from '../data/cardCatalog';
import { FIXED_MOCK_EXAM_COUNT, JOURNAL_QUESTION_COUNT } from '../data/counts';
import type {
  AppView,
  AttemptRecord,
  CardOwnedRecord,
  MockExamRecord,
  ReviewItem,
  ScoringScheme,
} from '../types';
import type { DailyJournalDraft, StudySessionDraft } from '../utils/db';
import { getScoringSchemeWeights } from '../utils/scoringScheme';
import {
  computeLearningStreak,
  computeSectionAccuracy,
  computeWeakestQ1Topic,
  computeWeeklySummary,
  formatStudyDuration,
  getLocalDateKey,
  getNextExamCountdown,
  getTodayDailyQuickWrongQueue,
  isDeprecatedQuestionId,
} from '../utils/studyStats';
import { PWAInstallButton } from './PWAControls';
import { WeeklyRingChart } from './WeeklyRingChart';

interface Props {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  cardCollection: Record<string, CardOwnedRecord>;
  examDate: string | null;
  scoringScheme?: ScoringScheme;
  hasExamDraft: boolean;
  dailyDraft: DailyJournalDraft | null;
  studyDraft?: StudySessionDraft | null;
  onChangeExamDate: (date: string | null) => void;
  onStartQuick: () => void;
  onStartDaily: () => void;
  onStartNewDaily: (excludeIds?: string[]) => void;
  onStartTargetedFive: () => void;
  onStartTodayWrongReview?: () => void;
  onStartReview: () => void;
  onResumeExam: () => void;
  onResumeStudyDraft?: () => void;
  onDiscardStudyDraft?: () => void;
  onOpenCards: () => void;
  onNavigate: (view: AppView) => void;
}

export const HomeView: React.FC<Props> = ({
  attempts,
  reviewQueue,
  mockExams,
  cardCollection,
  examDate,
  scoringScheme,
  hasExamDraft,
  dailyDraft,
  studyDraft,
  onChangeExamDate,
  onStartQuick,
  onStartDaily,
  onStartNewDaily,
  onStartTargetedFive,
  onStartTodayWrongReview,
  onStartReview,
  onResumeExam,
  onResumeStudyDraft,
  onDiscardStudyDraft,
  onOpenCards,
  onNavigate,
}) => {
  const [editingExamDate, setEditingExamDate] = useState(false);
  const now = Date.now();
  const weights = getScoringSchemeWeights(scoringScheme);
  const dueCount = reviewQueue.filter(
    (r) => r.nextReviewAt <= now && !isDeprecatedQuestionId(r.questionId)
  ).length;
  const q1Acc = computeSectionAccuracy(attempts, 'q1', 10);
  const q2Acc = computeSectionAccuracy(attempts, 'q2', 10);
  const q3Acc = computeSectionAccuracy(attempts, 'q3', 10);
  const latestExam = mockExams[0];
  const streak = computeLearningStreak(attempts, now);
  const weakTopic = computeWeakestQ1Topic(attempts);
  const weekly = computeWeeklySummary(attempts, mockExams, now);
  const countdown = getNextExamCountdown(examDate, now);
  const maxDayCount = Math.max(
    5,
    ...weekly.dailyBars.map((b) => b.count + (b.hasExam ? 1 : 0))
  );

  const todayKey = getLocalDateKey(now);
  const todayCount = attempts.filter((a) => getLocalDateKey(a.timestamp) === todayKey).length;
  const todayQuickCount = attempts.filter(
    (a) => a.mode === 'quick' && getLocalDateKey(a.timestamp) === todayKey
  ).length;
  const todayWrongQueue = getTodayDailyQuickWrongQueue(attempts, now);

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
    <div className="space-y-3.5 sm:space-y-5 lg:space-y-6 fade-in-fast">
      {/* Weekly Learning Dashboard (tap body to open History, tap countdown to edit date) */}
      <section
        className="rounded-3xl border border-slate-200 hover:border-teal-300/80 transition-colors boki-progress-panel p-4 sm:p-5 text-slate-900 space-y-3"
        aria-label="今週の学習経過"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-left text-xs sm:text-[13px] font-bold text-slate-900 hover:text-[#0F766E] transition-colors whitespace-nowrap min-h-[32px] inline-flex items-center"
            >
              今週の学習
            </button>
            <PWAInstallButton iconOnly />
          </div>

          <button
            type="button"
            onClick={() => setEditingExamDate((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 -mr-1.5 text-[11px] sm:text-xs font-mono tabular-nums font-semibold text-[#1E3A8A] hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0 min-h-[32px]"
            title="受験予定日を変更"
          >
            <Calendar className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
            <span>
              {countdown.label} {countdown.shortDate}{' '}
              {countdown.daysRemaining > 0
                ? `あと${countdown.daysRemaining}日`
                : countdown.daysRemaining === 0
                ? '本日'
                : '経過'}
            </span>
          </button>
        </div>

        {editingExamDate && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/75 px-3 py-2.5 flex flex-wrap items-center gap-2 text-xs">
            <label className="font-semibold text-blue-950 whitespace-nowrap" htmlFor="exam-date-input">
              受験予定日
            </label>
            <input
              id="exam-date-input"
              type="date"
              value={examDate ?? countdown.dateStr}
              onChange={(e) => onChangeExamDate(e.target.value || null)}
              className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {countdown.isCustom && (
              <button
                type="button"
                onClick={() => onChangeExamDate(null)}
                className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-blue-900 hover:bg-blue-100 whitespace-nowrap"
              >
                統一試験日に戻す
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditingExamDate(false)}
              className="ml-auto rounded-lg bg-[#1E3A8A] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-900 whitespace-nowrap"
            >
              閉じる
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="group w-full text-left flex items-center gap-4 sm:gap-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-2xl"
          aria-label="学習履歴画面を開く"
        >
          {/* 7-segment Mon–Sun lit progress ring */}
          <WeeklyRingChart days={weekly.dailyBars} size={90} strokeWidth={10} />

          {/* Right side: KPI triad + 7-day bar chart */}
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">学習時間</p>
                <p className="font-mono tabular-nums text-sm sm:text-lg font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
                  {formatStudyDuration(weekly.weekDurationSec)}
                </p>
              </div>
              <div className="min-w-0 border-l border-slate-200/80 pl-2 sm:pl-3">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">仕訳解答</p>
                <p className="font-mono tabular-nums text-sm sm:text-lg font-extrabold text-slate-900 leading-tight mt-0.5">
                  {weekly.weekQ1Count}
                  <span className="text-[10px] sm:text-xs font-semibold text-slate-500 ml-0.5">
                    問
                  </span>
                </p>
              </div>
              <div className="min-w-0 border-l border-slate-200/80 pl-2 sm:pl-3">
                <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">正答率</p>
                <p className="font-mono tabular-nums text-sm sm:text-lg font-extrabold text-[#0F766E] leading-tight mt-0.5">
                  {weekly.weekAccuracy !== null ? `${weekly.weekAccuracy}%` : '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 items-end pt-1 border-t border-slate-100">
              {weekly.dailyBars.map((bar) => {
                const effective = bar.count + (bar.hasExam ? 1 : 0);
                const pct =
                  effective > 0 ? Math.max(24, Math.round((effective / maxDayCount) * 100)) : 0;
                return (
                  <div
                    key={bar.dateKey}
                    className="flex flex-col items-center gap-0.5"
                    title={`${bar.label}: ${bar.count}問${bar.hasExam ? ' + 模試' : ''}`}
                  >
                    <div className="w-full h-8 sm:h-9 flex flex-col items-center justify-end gap-0.5">
                      {bar.count > 0 && (
                        <span className="font-mono tabular-nums text-[8.5px] sm:text-[9px] text-slate-500 leading-none">
                          {bar.count}
                        </span>
                      )}
                      <div
                        className={`w-full max-w-[16px] rounded-t-sm transition-all ${
                          effective === 0
                            ? 'h-[3px] rounded-sm bg-slate-200/80'
                            : bar.isToday
                            ? 'bg-gradient-to-t from-[#0F766E] to-teal-400'
                            : bar.count > 0
                            ? 'bg-teal-400/80'
                            : 'bg-blue-400/80'
                        }`}
                        style={effective > 0 ? { height: `${Math.min(72, pct * 0.72)}%` } : undefined}
                      />
                    </div>
                    <span
                      className={`text-[9.5px] sm:text-[10px] leading-none ${
                        bar.isToday ? 'font-bold text-[#0F766E]' : 'text-slate-400'
                      }`}
                    >
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </button>
      </section>

      {/* Quick 1-Question Entry (between 今週の学習 and 今日の仕訳5題) */}
      <section aria-label="サクッと一題">
        <button
          type="button"
          onClick={onStartQuick}
          className="group relative w-full text-left rounded-3xl boki-quick-tile border border-blue-300/40 p-4 sm:p-5 text-white flex items-center justify-between gap-3 overflow-hidden hover:brightness-105 active:scale-[0.985] transition-all"
        >
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <span
              className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/25 text-4xl sm:text-[42px] leading-none shadow-sm shrink-0 group-hover:scale-105 group-hover:rotate-3 transition-transform select-none"
              aria-hidden="true"
            >
              ⚡
            </span>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                サクッと一題
              </h2>
              <p className="text-xs sm:text-sm text-blue-50/90 mt-1 leading-snug">
                大問1から1問だけ・スキマ時間に
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0 text-right">
            {todayQuickCount > 0 && (
              <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-blue-50">
                今日 {todayQuickCount}題
              </span>
            )}
            <ArrowRight className="w-4 h-4 text-blue-100/90 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </section>

      {/* Primary Hero: Full-width 今日の仕訳5題 */}
      <section aria-label="メインメニュー">
        <button
          type="button"
          onClick={onStartDaily}
          className="group relative w-full text-left rounded-3xl boki-daily-tile border border-teal-300/40 p-4 sm:p-5 text-white flex flex-col justify-between gap-4 overflow-hidden hover:brightness-105 active:scale-[0.985] transition-all"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <span
                className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/25 text-4xl sm:text-[42px] leading-none shadow-sm shrink-0 group-hover:scale-105 group-hover:-rotate-3 transition-transform select-none"
                aria-hidden="true"
              >
                📒
              </span>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                  今日の仕訳5題
                </h1>
                <p className="text-xs sm:text-sm text-teal-50/90 mt-1 leading-snug">
                  {dailyDraft
                    ? '途中から再開できます'
                    : streak.dailyClearedToday
                    ? '大問1のみ・もう1セット挑戦可'
                    : '大問1のみ・3問正解でカード獲得'}
                </p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0 text-right">
              <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-teal-50">
                {dailyDraft
                  ? `${dailyDoneCount}/${dailyTotalCount}`
                  : streak.dailyClearedToday
                  ? '本日クリア ✓'
                  : `今日 ${todayCount}題`}
              </span>
              <ArrowRight className="w-4 h-4 text-teal-100/90 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          {/* 5-segment progress bar */}
          <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
            {Array.from({ length: dailyTotalCount }).map((_, idx) => {
              const filled = dailyDraft
                ? idx < dailyDoneCount
                : streak.dailyClearedToday
                ? true
                : false;
              return (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-colors ${
                    filled ? 'bg-amber-300' : 'bg-white/25'
                  }`}
                />
              );
            })}
          </div>
        </button>
      </section>

      {/* Today's batch wrong review from 今日の仕訳 & サクッと一題 */}
      {todayWrongQueue.length > 0 && onStartTodayWrongReview && (
        <button
          type="button"
          onClick={onStartTodayWrongReview}
          className="w-full text-left rounded-2xl border border-rose-200 bg-rose-50 hover:border-rose-400 text-rose-950 px-4 py-3 flex items-center justify-between gap-3 transition-colors active:scale-[0.995]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-rose-200/70 text-rose-900">
              <RotateCcw className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                今日の間違い復習（{todayWrongQueue.length}問）
              </p>
              <p className="text-[11px] text-rose-800 truncate">
                リストから選んで1問ずつ復習できます
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 text-rose-900">
            <span>一覧</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* Quick launcher: Weakest topic 3 (or unattempted 3) */}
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
              {weakTopic ? `苦手分野3題：${weakTopic.topic}` : '未出題の仕訳3題'}
            </p>
            <p
              className={`text-[11px] truncate ${
                weakTopic ? 'text-amber-800' : 'text-slate-500'
              }`}
            >
              {weakTopic
                ? `正答率 ${weakTopic.rate}%（誤答 ${weakTopic.wrong}回）を集中練習`
                : 'まだ解いていない仕訳問題から3題を厳選'}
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

      {/* Resume strip for manually saved non-daily study session */}
      {studyDraft && onResumeStudyDraft && (
        <div className="rounded-xl border border-slate-300 bg-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 text-sm text-slate-900">
            <p className="font-medium truncate">保存した演習：{studyDraft.title}</p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              進捗 {studyDraft.results.length}/{studyDraft.queue.length}問 ·{' '}
              {studyDraft.index + 1}問目から再開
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

      {/* Unified Card Collection Entry & Category Progress Card */}
      <button
        type="button"
        onClick={onOpenCards}
        className="group w-full text-left rounded-2xl border border-amber-300/40 boki-folio-banner p-3.5 sm:p-4 text-white shadow-sm hover:border-amber-300/75 active:scale-[0.995] transition-all space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-amber-300/15 border border-amber-200/35 text-2xl sm:text-[28px] leading-none shrink-0 group-hover:scale-105 group-hover:rotate-3 transition-transform select-none"
              aria-hidden="true"
            >
              🃏
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight truncate">
                Collection
              </h2>
              <p className="font-mono tabular-nums text-[11px] sm:text-xs text-amber-100/90 mt-0.5 leading-snug">
                {ownedCardsCount} / {totalCards} 枚収集 · {cardPct}%
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-300 shrink-0 group-hover:translate-x-0.5 transition-transform" />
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
              第1問仕訳{JOURNAL_QUESTION_COUNT}問 · 第2問帳簿 · 第3問決算表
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
              固定{FIXED_MOCK_EXAM_COUNT}セット＋ランダム組立ての本番風試験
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
            { label: '第1問 仕訳', stat: q1Acc, max: `${weights.q1}点配分` },
            { label: '第2問 帳簿・勘定', stat: q2Acc, max: `${weights.q2}点配分` },
            { label: '第3問 決算・財務諸表', stat: q3Acc, max: `${weights.q3}点配分` },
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

      <footer className="pt-2 border-t border-slate-200 text-[11px] text-slate-500">
        <p className="leading-relaxed">
          ※独自の学習用ツールであり、日本商工会議所とは提携していません。採点方式は学習目安です。
        </p>
      </footer>
    </div>
  );
};
