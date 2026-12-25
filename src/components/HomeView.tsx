import React from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { FIXED_MOCK_EXAMS } from '../data/mockExams';
import type { AppView, AttemptRecord, MockExamRecord, ReviewItem } from '../types';
import { computeSectionAccuracy } from '../utils/studyEngine';
import { OfflineReadinessText, PWAInstallButton } from './PWAControls';

interface Props {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  hasExamDraft: boolean;
  onStartDaily: () => void;
  onStartReview: () => void;
  onResumeExam: () => void;
  onNavigate: (view: AppView) => void;
}

export const HomeView: React.FC<Props> = ({
  attempts,
  reviewQueue,
  mockExams,
  hasExamDraft,
  onStartDaily,
  onStartReview,
  onResumeExam,
  onNavigate,
}) => {
  const now = Date.now();
  const dueCount = reviewQueue.filter((r) => r.nextReviewAt <= now).length;
  const q1Acc = computeSectionAccuracy(attempts, 'q1', 10);
  const q2Acc = computeSectionAccuracy(attempts, 'q2', 10);
  const q3Acc = computeSectionAccuracy(attempts, 'q3', 10);
  const latestExam = mockExams[0];

  const todayCount = attempts.filter((a) => {
    const d = new Date(a.timestamp);
    const t = new Date();
    return (
      d.getFullYear() === t.getFullYear() &&
      d.getMonth() === t.getMonth() &&
      d.getDate() === t.getDate()
    );
  }).length;

  return (
    <div className="space-y-6 lg:space-y-8 fade-in-fast">
      {/* Hero / Today's primary CTA */}
      <section className="rounded-2xl bg-[#1E3A8A] text-white p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-blue-200 tracking-wide">
              2027年4月以降 新配点対応（45 / 25 / 30） · ログイン不要
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-balance">
              スキマ時間の仕訳演習から、本番形式のCBT模試まで。
            </h1>
            <p className="text-sm text-blue-100 leading-relaxed">
              今日の10問は「仕訳5・帳簿小問2・決算整理小問3」でバランスよく出題。直近の正答率に応じて難易度を自動調整します。
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onStartDaily}
              className="min-h-[48px] px-6 rounded-xl bg-white text-[#1E3A8A] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-blue-50 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>今日の10問を始める</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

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

      {/* 4 Core Entry Cards (matching spec §5) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={onStartDaily}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="flex items-start justify-between">
            <BookOpen className="w-5 h-5 text-[#1E3A8A]" />
            <span className="text-xs font-mono tabular-nums text-slate-500">今日 {todayCount}題</span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">今日の10問</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              仕訳5 · 帳簿2 · 決算3の自動配合ドリル
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('topics')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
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
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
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
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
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

      {/* PWA readiness & install row + quiet official disclaimer */}
      <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-200 text-xs text-slate-500">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <OfflineReadinessText />
            <span aria-hidden="true">·</span>
            <span>データは端末内（IndexedDB）に自動保存</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            本アプリは独自の学習用ツールであり、日本商工会議所および各地商工会議所とは提携していません。採点方式は学習目安です。
          </p>
        </div>
        <PWAInstallButton compact />
      </footer>
    </div>
  );
};
