import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { JOURNAL_QUESTIONS } from '../data/journalQuestions';
import { Q2_FULL_SETS, Q3_FULL_SETS } from '../data/tableUnits';
import type {
  AppSettings,
  AttemptRecord,
  BackupPayload,
  CardOwnedRecord,
  MockExamRecord,
  ReviewItem,
} from '../types';
import { buildBackupPayload, validateAndParseBackup } from '../utils/db';
import { formatNumber } from '../utils/scoring';
import { getScoringSchemeWeights } from '../utils/scoringScheme';
import {
  computeDailyActivitySeries,
  computeHistoryDayLogs,
  computeLearningStreak,
  computeMonthlyActivitySeries,
  computeOverallStudyStats,
  computeSectionAccuracy,
  computeTableBlankWeaknessStats,
  computeWeeklyActivitySeries,
  computeWeeklySummary,
  formatStudyDuration,
  getLocalDateKey,
  getSectionLabel,
} from '../utils/studyEngine';
import { isDeprecatedQuestionId } from '../utils/studyStats';
import { DonutChart } from './DonutChart';
import { WeeklyRingChart } from './WeeklyRingChart';

interface Props {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  settings: AppSettings;
  cardCollection: Record<string, CardOwnedRecord>;
  onUpdateSettings: (next: AppSettings) => void;
  onStartReview: () => void;
  onRetryMockWrong?: (queue: { section: 'q1' | 'q2' | 'q3'; id: string }[], title?: string) => void;
  onOpenTopicPicker?: (dateKey: string, displayDate: string, topic: string) => void;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onResetAll: () => Promise<void>;
}

type TrendGranularity = 'day' | 'week' | 'month';
type TrendMetric = 'count' | 'time';
type DayRange = 7 | 14 | 30;

export const HistoryView: React.FC<Props> = ({
  attempts,
  reviewQueue,
  mockExams,
  settings,
  cardCollection,
  onUpdateSettings,
  onStartReview,
  onRetryMockWrong,
  onOpenTopicPicker,
  onRestoreBackup,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // History drill-down controls
  const [granularity, setGranularity] = useState<TrendGranularity>('day');
  const [dayRange, setDayRange] = useState<DayRange>(14);
  const [metric, setMetric] = useState<TrendMetric>('count');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [expandedMockId, setExpandedMockId] = useState<string | null>(null);
  const [visibleDayLimit, setVisibleDayLimit] = useState(14);

  const now = Date.now();
  const dueItems = reviewQueue
    .filter((r) => r.nextReviewAt <= now && !isDeprecatedQuestionId(r.questionId))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  const upcomingItems = reviewQueue
    .filter((r) => r.nextReviewAt > now && !isDeprecatedQuestionId(r.questionId))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  const overall = useMemo(
    () => computeOverallStudyStats(attempts, mockExams, now),
    [attempts, mockExams, now]
  );
  const streak = useMemo(
    () => computeLearningStreak(attempts, now),
    [attempts, now]
  );
  const weekly = useMemo(
    () => computeWeeklySummary(attempts, mockExams, now),
    [attempts, mockExams, now]
  );
  const blankWeakness = useMemo(
    () => computeTableBlankWeaknessStats(attempts, mockExams),
    [attempts, mockExams]
  );

  const series = useMemo(() => {
    if (granularity === 'day') {
      return computeDailyActivitySeries(attempts, mockExams, dayRange, now);
    }
    if (granularity === 'week') {
      return computeWeeklyActivitySeries(attempts, mockExams, 8, now);
    }
    return computeMonthlyActivitySeries(attempts, mockExams, 6, now);
  }, [attempts, mockExams, granularity, dayRange, now]);

  const activePoint = useMemo(() => {
    if (series.length === 0) return null;
    if (selectedKey) {
      const hit = series.find((p) => p.key === selectedKey);
      if (hit) return hit;
    }
    return series[series.length - 1];
  }, [series, selectedKey]);

  const maxBarValue = useMemo(() => {
    const rawMax = Math.max(
      0,
      ...series.map((p) => (metric === 'count' ? p.totalCount : Math.ceil(p.durationSec / 60)))
    );
    if (metric === 'count') return Math.max(5, rawMax);
    return Math.max(10, rawMax);
  }, [series, metric]);

  const { days: allDayLogs, months: availableMonths } = useMemo(
    () => computeHistoryDayLogs(attempts, mockExams),
    [attempts, mockExams]
  );

  const filteredDayLogs = useMemo(() => {
    if (monthFilter === 'all') return allDayLogs;
    return allDayLogs.filter((d) => d.monthKey === monthFilter);
  }, [allDayLogs, monthFilter]);

  const displayedDayLogs = filteredDayLogs.slice(0, visibleDayLimit);
  const remainingDayCount = Math.max(0, filteredDayLogs.length - displayedDayLogs.length);

  const toggleDayExpand = (dateKey: string) => {
    setExpandedDays((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const handleExport = () => {
    const payload = buildBackupPayload({
      attempts,
      reviewQueue,
      mockExams,
      settings,
      cardCollection,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = getLocalDateKey();
    a.href = url;
    a.download = `boki3-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onUpdateSettings({ ...settings, lastBackupAt: payload.exportedAt });
    setFeedback({ type: 'ok', text: 'バックアップJSONを書き出しました。' });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const validated = validateAndParseBackup(text);
      if (validated.ok === false) {
        setFeedback({ type: 'err', text: validated.error });
        return;
      }
      await onRestoreBackup(validated.payload);
      setFeedback({
        type: 'ok',
        text: `復元完了：学習履歴 ${validated.payload.attempts.length}件・模試結果 ${validated.payload.mockExams.length}件`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'ファイルの読み込みに失敗しました。' });
    }
  };

  // Chronological chart points for mock exam score trend
  const chartData = [...mockExams].reverse().slice(-8);

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });

  const formatFullDate = (ts: number) =>
    new Date(ts).toLocaleString('ja-JP', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const backupOverdue =
    attempts.length >= 10 &&
    (!settings.lastBackupAt || now - settings.lastBackupAt > 14 * 24 * 60 * 60 * 1000);

  const sectionShareItems = [
    { label: '第1問 仕訳', count: overall.q1Count, dur: overall.q1DurationSec, color: '#0D9488' },
    { label: '第2問 帳簿', count: overall.q2Count, dur: overall.q2DurationSec, color: '#2563EB' },
    { label: '第3問 決算', count: overall.q3Count, dur: overall.q3DurationSec, color: '#D97706' },
  ];

  // SVG bar chart geometry
  const barChartW = 600;
  const barChartH = 186;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const plotW = barChartW - padL - padR;
  const plotH = barChartH - padT - padB;
  const slotW = series.length > 0 ? plotW / series.length : plotW;
  const barW = Math.min(34, Math.max(8, slotW * 0.58));

  return (
    <div className="space-y-5 sm:space-y-6 fade-in-fast">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">学習履歴・復習・データ管理</h1>
          <p className="text-xs text-slate-500 mt-1">
            累計解答 {attempts.length}回 · 模試受験 {mockExams.length}回 · 端末内自動保存
          </p>
        </div>
      </div>

      {/* All-Time & Weekly Summary Hero (light palette matching the rest of the app) */}
      <section className="rounded-3xl border border-slate-200 boki-progress-panel p-4 sm:p-6 text-slate-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex items-center gap-4 sm:gap-5">
            <WeeklyRingChart days={weekly.dailyBars} size={96} strokeWidth={10} />
            <div className="sm:hidden min-w-0 space-y-1">
              <p className="text-[11px] text-slate-500">累計学習時間</p>
              <p className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 leading-tight">
                {formatStudyDuration(overall.totalDurationSec)}
              </p>
              <p className="text-[11px] text-[#0F766E] font-mono tabular-nums font-medium">
                今日 {overall.todayCount}問 · {formatStudyDuration(overall.todayDurationSec)}
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-3.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="hidden sm:block min-w-0">
                <p className="text-[11px] text-slate-500">累計学習時間</p>
                <p className="font-mono tabular-nums text-xl font-extrabold text-slate-900 mt-0.5 truncate">
                  {formatStudyDuration(overall.totalDurationSec)}
                </p>
              </div>
              <div className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-3.5">
                <p className="text-[11px] text-slate-500">累計解答</p>
                <p className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
                  {overall.totalCount}
                  <span className="text-xs font-semibold text-slate-500 ml-0.5">問</span>
                </p>
              </div>
              <div className="min-w-0 border-l border-slate-200 pl-3.5">
                <p className="text-[11px] text-slate-500">累計正答率</p>
                <p className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-[#0F766E] mt-0.5">
                  {overall.overallAccuracy !== null ? `${overall.overallAccuracy}%` : '—'}
                </p>
              </div>
              <div className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-3.5">
                <p className="text-[11px] text-slate-500">連続 / 累計日数</p>
                <p className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-amber-600 mt-0.5">
                  {streak.streakDays}
                  <span className="text-xs font-semibold text-slate-400 ml-0.5">
                    /{overall.studyDays}日
                  </span>
                </p>
              </div>
            </div>

            {/* Stacked section distribution strip */}
            <div className="space-y-1.5">
              <div className="flex h-2 w-full rounded-full bg-slate-100 overflow-hidden gap-[1px]">
                {overall.totalCount > 0 &&
                  sectionShareItems.map((s) =>
                    s.count > 0 ? (
                      <div
                        key={s.label}
                        style={{
                          width: `${(s.count / overall.totalCount) * 100}%`,
                          backgroundColor: s.color,
                        }}
                      />
                    ) : null
                  )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 font-mono tabular-nums">
                {sectionShareItems.map((s) => (
                  <span key={s.label} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="font-sans text-slate-600">{s.label}</span>
                    <span className="text-slate-900 font-semibold">{s.count}問</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {overall.totalCount > 0 && overall.trackedDurationAttempts === 0 && (
          <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            ※ 学習時間の自動計測は、更新以降の解答（および模擬試験）から記録・加算されます。
          </p>
        )}
      </section>

      {/* Interactive Trend Chart: Day / Week / Month */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">学習の推移</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              バーをタップすると、その期間の詳細を表示します
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity tabs */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100">
              {(
                [
                  { id: 'day', label: '日別' },
                  { id: 'week', label: '週別' },
                  { id: 'month', label: '月別' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setGranularity(tab.id);
                    setSelectedKey(null);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    granularity === tab.id
                      ? 'bg-white text-slate-900 shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Metric tabs */}
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100">
              {(
                [
                  { id: 'count', label: '問題数' },
                  { id: 'time', label: '学習時間' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMetric(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    metric === tab.id
                      ? 'bg-[#0F766E] text-white shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sub-range selector for day view */}
        {granularity === 'day' && (
          <div className="flex items-center gap-1.5">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDayRange(d);
                  setSelectedKey(null);
                }}
                className={`px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors ${
                  dayRange === d
                    ? 'border-[#0F766E] bg-teal-50 text-[#0F766E] font-bold'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                直近{d}日
              </button>
            ))}
          </div>
        )}

        {/* SVG Bar Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${barChartW} ${barChartH}`}
            className={`w-full h-auto ${series.length >= 20 ? 'min-w-[540px]' : 'min-w-[320px]'}`}
            role="img"
            aria-label="学習履歴バーチャート"
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((frac) => {
              const val = Math.round(maxBarValue * frac);
              const y = padT + plotH * (1 - frac);
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={barChartW - padR}
                    y2={y}
                    stroke={frac === 0 ? '#CBD5E1' : '#E2E8F0'}
                    strokeWidth="1"
                    strokeDasharray={frac > 0 ? '3 3' : undefined}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {metric === 'count' ? val : `${val}分`}
                  </text>
                </g>
              );
            })}

            {series.map((pt, i) => {
              const rawVal =
                metric === 'count' ? pt.totalCount : Math.ceil(pt.durationSec / 60);
              const barH = rawVal > 0 ? Math.max(5, (rawVal / maxBarValue) * plotH) : 0;
              const cx = padL + slotW * i + slotW / 2;
              const x = cx - barW / 2;
              const y = padT + plotH - barH;
              const isSelected = activePoint?.key === pt.key;
              const showXLabel =
                series.length <= 14 ||
                i === 0 ||
                i === series.length - 1 ||
                i % 5 === 0;

              return (
                <g
                  key={pt.key}
                  className="cursor-pointer"
                  onClick={() => setSelectedKey(pt.key)}
                >
                  {/* Wide hit area */}
                  <rect
                    x={padL + slotW * i}
                    y={padT - 6}
                    width={slotW}
                    height={plotH + padB + 4}
                    fill={isSelected ? 'rgba(15, 118, 110, 0.06)' : 'transparent'}
                    rx="4"
                  />
                  {rawVal > 0 ? (
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="3"
                      fill={
                        isSelected
                          ? '#0F766E'
                          : pt.isCurrent
                          ? '#14B8A6'
                          : metric === 'count'
                          ? '#3B82F6'
                          : '#0D9488'
                      }
                      opacity={isSelected || pt.isCurrent ? 1 : 0.72}
                    />
                  ) : (
                    <rect
                      x={x}
                      y={padT + plotH - 2}
                      width={barW}
                      height={2}
                      rx="1"
                      fill="#E2E8F0"
                    />
                  )}

                  {rawVal > 0 && (isSelected || series.length <= 14) && (
                    <text
                      x={cx}
                      y={Math.max(10, y - 4)}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#0F766E' : '#475569'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {rawVal}
                    </text>
                  )}

                  {showXLabel && (
                    <text
                      x={cx}
                      y={barChartH - 8}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isSelected || pt.isCurrent ? '700' : '400'}
                      fill={isSelected ? '#0F766E' : pt.isCurrent ? '#0F172A' : '#64748B'}
                    >
                      {pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Inline readout strip for selected bar */}
        {activePoint && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900">{activePoint.fullLabel}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-slate-700">
              <span>{activePoint.totalCount}問解答</span>
              <span className="text-slate-400">·</span>
              <span>{formatStudyDuration(activePoint.durationSec)}</span>
              <span className="text-slate-400">·</span>
              <span>
                正答率 {activePoint.accuracy !== null ? `${activePoint.accuracy}%` : '—'}
              </span>
              {activePoint.examCount > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-blue-700 font-semibold">模試{activePoint.examCount}回</span>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Donut Breakdown Row */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5">
          <h2 className="text-sm font-semibold text-slate-900">分野別の解答内訳</h2>
          <div className="flex items-center gap-5">
            <DonutChart
              size={104}
              strokeWidth={12}
              trackColor="#E2E8F0"
              segments={sectionShareItems.map((s) => ({
                value: s.count,
                color: s.color,
                label: s.label,
              }))}
              centerValue={`${overall.totalCount}`}
              centerSub="累計問数"
              valueClassName="text-lg font-extrabold text-slate-900"
              subClassName="text-[9.5px] text-slate-500"
              ariaLabel={`分野別解答数 第1問${overall.q1Count}問 第2問${overall.q2Count}問 第3問${overall.q3Count}問`}
            />
            <div className="flex-1 min-w-0 space-y-2.5 text-xs">
              {sectionShareItems.map((s) => {
                const share =
                  overall.totalCount > 0 ? Math.round((s.count / overall.totalCount) * 100) : 0;
                return (
                  <div key={s.label} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 font-semibold whitespace-nowrap">
                      {s.count}問{' '}
                      <span className="text-slate-400 font-normal">({share}%)</span>
                    </span>
                  </div>
                );
              })}
              {overall.examDurationSec > 0 && (
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 font-mono tabular-nums">
                  模試時間：{formatStudyDuration(overall.examDurationSec)}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5">
          <h2 className="text-sm font-semibold text-slate-900">正答・誤答のバランス</h2>
          <div className="flex items-center gap-5">
            <DonutChart
              size={104}
              strokeWidth={12}
              trackColor="#E2E8F0"
              segments={[
                { value: overall.totalCorrect, color: '#059669', label: '正解' },
                { value: overall.totalWrong, color: '#E11D48', label: '誤答' },
              ]}
              centerValue={overall.overallAccuracy !== null ? `${overall.overallAccuracy}%` : '—'}
              centerSub="正答率"
              valueClassName="text-lg font-extrabold text-slate-900"
              subClassName="text-[9.5px] text-slate-500"
              ariaLabel={`正解${overall.totalCorrect}問 誤答${overall.totalWrong}問`}
            />
            <div className="flex-1 min-w-0 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                  <span>正解</span>
                </span>
                <span className="font-mono tabular-nums text-emerald-700 font-bold">
                  {overall.totalCorrect}問
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                  <span>誤答</span>
                </span>
                <span className="font-mono tabular-nums text-rose-700 font-bold">
                  {overall.totalWrong}問
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 font-mono tabular-nums">
                今日：{overall.todayCount}問解答 · {formatStudyDuration(overall.todayDurationSec)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Expandable Daily History Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">日別の学習記録</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              各日をタップすると分野別の内訳と模試結果を確認できます
            </p>
          </div>
          {availableMonths.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setMonthFilter('all');
                  setVisibleDayLimit(14);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  monthFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                全期間
              </button>
              {availableMonths.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setMonthFilter(m.key);
                    setVisibleDayLimit(31);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    monthFilter === m.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {displayedDayLogs.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            まだ学習記録がありません。今日の仕訳5題を解くとここに日別の履歴が貯まります。
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayedDayLogs.map((day) => {
              const isOpen = !!expandedDays[day.dateKey];
              const sectionParts = [
                day.q1Count > 0 ? `仕訳${day.q1Count}` : null,
                day.q2Count > 0 ? `帳簿${day.q2Count}` : null,
                day.q3Count > 0 ? `決算${day.q3Count}` : null,
              ]
                .filter(Boolean)
                .join('・');

              return (
                <div key={day.dateKey} className="py-1">
                  <button
                    type="button"
                    onClick={() => toggleDayExpand(day.dateKey)}
                    className="w-full py-2.5 px-1.5 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 w-[68px] shrink-0">
                        {day.displayDate}
                        <span className="text-[11px] font-normal text-slate-500 ml-0.5">
                          ({day.weekdayLabel})
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                          {day.totalCount}問解答
                          {day.exams.length > 0 && (
                            <span className="ml-2 text-[11px] text-blue-700 font-semibold">
                              ＋模試{day.exams.length}回
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {sectionParts || '模試のみ'}
                          {' · '}
                          {formatStudyDuration(day.durationSec)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {day.accuracy !== null && (
                        <div className="text-right">
                          <span
                            className={`font-mono tabular-nums text-xs sm:text-sm font-bold ${
                              day.accuracy >= 70 ? 'text-emerald-700' : 'text-slate-800'
                            }`}
                          >
                            {day.accuracy}%
                          </span>
                          <div className="w-12 h-1.5 rounded-full bg-slate-100 overflow-hidden mt-0.5">
                            <div
                              className={`h-full rounded-full ${
                                day.accuracy >= 70 ? 'bg-emerald-500' : 'bg-blue-500'
                              }`}
                              style={{ width: `${day.accuracy}%` }}
                            />
                          </div>
                        </div>
                      )}
                      <span className="text-slate-400">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mx-1.5 mb-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5 text-xs">
                      {day.topics.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-600">
                            分野別内訳（タップで問題一覧・正誤を確認）
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {day.topics.map((tp) => {
                              const r = Math.round((tp.correct / tp.count) * 100);
                              const canOpenPicker =
                                !!onOpenTopicPicker && tp.questionEntries.length > 0;
                              const canRetry =
                                !!onRetryMockWrong && tp.questionQueue.length > 0;
                              if (canOpenPicker || canRetry) {
                                return (
                                  <button
                                    key={tp.topic}
                                    type="button"
                                    onClick={() => {
                                      if (canOpenPicker) {
                                        onOpenTopicPicker(day.dateKey, day.displayDate, tp.topic);
                                      } else if (canRetry) {
                                        onRetryMockWrong(
                                          tp.questionQueue,
                                          `${day.displayDate} ${tp.topic} の再挑戦`
                                        );
                                      }
                                    }}
                                    className="w-full text-left flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-2 border border-slate-200 hover:border-teal-400 hover:bg-teal-50/40 active:scale-[0.99] transition-colors"
                                  >
                                    <span className="text-slate-800 font-medium truncate">
                                      {tp.topic}
                                    </span>
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700 shrink-0">
                                      <span>
                                        {tp.correct}/{tp.count}
                                      </span>
                                      <span
                                        className={`font-semibold ${
                                          r >= 70 ? 'text-emerald-700' : 'text-amber-700'
                                        }`}
                                      >
                                        {r}%
                                      </span>
                                      <RotateCcw className="w-3 h-3 text-[#0F766E] ml-0.5" />
                                    </span>
                                  </button>
                                );
                              }
                              return (
                                <div
                                  key={tp.topic}
                                  className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-slate-100"
                                >
                                  <span className="text-slate-800 truncate">{tp.topic}</span>
                                  <span className="font-mono tabular-nums text-slate-700 shrink-0">
                                    {tp.correct}/{tp.count}
                                    <span
                                      className={`ml-1.5 font-semibold ${
                                        r >= 70 ? 'text-emerald-700' : 'text-amber-700'
                                      }`}
                                    >
                                      {r}%
                                    </span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {day.exams.length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-slate-200/70">
                          <p className="text-[11px] font-semibold text-blue-900">この日の模試</p>
                          {day.exams.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-blue-100"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 truncate">{ex.title}</p>
                                <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                  {formatStudyDuration(ex.durationSec)} · Q1 {ex.q1Score} / Q2{' '}
                                  {ex.q2Score} / Q3 {ex.q3Score}
                                </p>
                              </div>
                              <span
                                className={`font-mono tabular-nums font-bold shrink-0 ${
                                  ex.passed ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                {ex.totalScore}点
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {remainingDayCount > 0 && (
          <button
            type="button"
            onClick={() => setVisibleDayLimit((v) => v + 20)}
            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
          >
            さらに過去の記録を表示（残り{remainingDayCount}日）
          </button>
        )}
      </section>

      {/* Section Accuracy Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">分野別 正答率と自動難易度調整</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(['q1', 'q2', 'q3'] as const).map((sec) => {
            const st = computeSectionAccuracy(attempts, sec, 10);
            const levelHint =
              st.count < 3 || st.rate === null
                ? '標準中心（判定中）'
                : st.rate < 50
                ? '基礎を重視して出題中'
                : st.rate < 80
                ? '標準を中心にバランス出題中'
                : '応用比率を高めて出題中';
            return (
              <div
                key={sec}
                className="space-y-2 pb-3 md:pb-0 border-b md:border-b-0 border-slate-100 last:border-b-0"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-slate-800">{getSectionLabel(sec)}</span>
                  <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                    {st.rate !== null ? `${st.rate}%` : '—'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      st.rate === null
                        ? 'bg-slate-200'
                        : st.rate >= 70
                        ? 'bg-emerald-600'
                        : 'bg-blue-600'
                    }`}
                    style={{ width: `${st.rate ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  直近{st.count}題 · 累計正答率 {st.totalRate !== null ? `${st.totalRate}%` : '—'}
                </p>
                <p className="text-[11px] text-blue-700 font-medium">{levelHint}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Q2/Q3 Blank-Level Topic Weakness Analytics */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              第2・第3問 空欄テーマ別 弱点分析
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              演習・模試で解いた空欄を「貸倒引当金」「経過勘定」「減価償却」などテーマ別に集計します。
            </p>
          </div>
          {blankWeakness.totalBlanks > 0 && (
            <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              {blankWeakness.totalBlanks}空欄（誤答 {blankWeakness.totalWrong}）
            </span>
          )}
        </div>

        {blankWeakness.stats.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            まだ空欄別の集計データがありません。第2・第3問の演習や模擬試験を解くと、ここに弱点テーマが表示されます。
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {blankWeakness.stats.map((item) => {
              const barColor =
                item.rate < 50
                  ? 'bg-rose-500'
                  : item.rate < 70
                  ? 'bg-amber-500'
                  : 'bg-emerald-600';
              const rateColor =
                item.rate < 50
                  ? 'text-rose-700'
                  : item.rate < 70
                  ? 'text-amber-700'
                  : 'text-emerald-700';
              return (
                <div
                  key={item.topic}
                  className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.topic}
                      </span>
                      <div className="flex items-baseline gap-2 shrink-0">
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">
                          誤答 {item.wrong}/{item.total}
                        </span>
                        <span className={`font-mono tabular-nums text-sm font-bold ${rateColor}`}>
                          {item.rate}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${item.rate}%` }}
                      />
                    </div>
                  </div>
                  {onRetryMockWrong && item.practiceQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onRetryMockWrong(item.practiceQueue, `弱点克服：${item.topic}`)
                      }
                      className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-teal-800 whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>解き直す（{item.practiceQueue.length}問）</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Mock Exam Score Trend SVG Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-slate-900">模試 得点推移（合格ライン70点）</h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            直近{chartData.length}回
          </span>
        </div>

        {chartData.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            まだ模擬試験の記録がありません。CBT模擬試験を受けると得点推移が表示されます。
          </p>
        ) : (
          <div className="space-y-4">
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 560 190"
                className="w-full min-w-[320px] h-auto"
                role="img"
                aria-label="模試の得点推移グラフ"
              >
                {/* Grid lines */}
                {[0, 25, 50, 70, 100].map((v) => {
                  const y = 160 - v * 1.4;
                  const isPass = v === 70;
                  return (
                    <g key={v}>
                      <line
                        x1="40"
                        y1={y}
                        x2="540"
                        y2={y}
                        stroke={isPass ? '#059669' : '#E2E8F0'}
                        strokeWidth={isPass ? 1.5 : 1}
                        strokeDasharray={isPass ? '4 4' : undefined}
                      />
                      <text
                        x="32"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill={isPass ? '#047857' : '#64748B'}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {v}
                      </text>
                    </g>
                  );
                })}

                {/* Line path */}
                {chartData.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#1E3A8A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={chartData
                      .map((d, i) => {
                        const x = 60 + (i * 460) / (chartData.length - 1);
                        const y = 160 - d.totalScore * 1.4;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* Points */}
                {chartData.map((d, i) => {
                  const x =
                    chartData.length === 1
                      ? 290
                      : 60 + (i * 460) / (chartData.length - 1);
                  const y = 160 - d.totalScore * 1.4;
                  return (
                    <g key={d.id}>
                      <circle
                        cx={x}
                        cy={y}
                        r="5"
                        fill={d.passed ? '#059669' : '#1E3A8A'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="#0F172A"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {d.totalScore}
                      </text>
                      <text x={x} y="179" textAnchor="middle" fontSize="10" fill="#64748B">
                        {formatDate(d.completedAt)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {mockExams.slice(0, 8).map((ex) => {
                const isOpen = expandedMockId === ex.id;
                const q2Unit = Q2_FULL_SETS.find((u) => u.id === ex.q2Id);
                const q3Unit = Q3_FULL_SETS.find((u) => u.id === ex.q3Id);
                const wrongQ1List = (ex.wrongQ1Ids ?? [])
                  .map((id) => JOURNAL_QUESTIONS.find((q) => q.id === id))
                  .filter((q): q is NonNullable<typeof q> => !!q);
                const q2MissedBlanks =
                  q2Unit && ex.q2WrongBlankIds
                    ? q2Unit.blanks.filter((b) => ex.q2WrongBlankIds!.includes(b.id))
                    : [];
                const q3MissedBlanks =
                  q3Unit && ex.q3WrongBlankIds
                    ? q3Unit.blanks.filter((b) => ex.q3WrongBlankIds!.includes(b.id))
                    : [];
                const weights = getScoringSchemeWeights(ex.scoringScheme);
                const retryQueue: { section: 'q1' | 'q2' | 'q3'; id: string }[] = [
                  ...(ex.wrongQ1Ids ?? [])
                    .filter((id) => !isDeprecatedQuestionId(id))
                    .map((id) => ({ section: 'q1' as const, id })),
                  ...(ex.q2Score < weights.q2 && q2Unit ? [{ section: 'q2' as const, id: q2Unit.id }] : []),
                  ...(ex.q3Score < weights.q3 && q3Unit ? [{ section: 'q3' as const, id: q3Unit.id }] : []),
                ];
                const fmtSec = (s: number) =>
                  `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
                return (
                  <div key={ex.id} className="py-1">
                    <button
                      type="button"
                      onClick={() => setExpandedMockId(isOpen ? null : ex.id)}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 rounded-lg px-1 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{ex.title}</p>
                        <p className="text-slate-500 mt-0.5">
                          {formatFullDate(ex.completedAt)} · 第1問 {ex.q1Score}/{weights.q1} · 第2問{' '}
                          {ex.q2Score}/{weights.q2} · 第3問 {ex.q3Score}/{weights.q3}
                          {ex.scoringScheme === 'current' ? '（現行配点）' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                            {ex.totalScore}点
                          </span>
                          <span
                            className={`block font-semibold ${
                              ex.passed ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {ex.passed ? '合格' : '不合格'}
                          </span>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="mt-1.5 mb-2 mx-1 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                        {ex.sectionTimeSec && (
                          <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                            時間配分：第1問 {fmtSec(ex.sectionTimeSec.q1)} ／ 第2問{' '}
                            {fmtSec(ex.sectionTimeSec.q2)} ／ 第3問 {fmtSec(ex.sectionTimeSec.q3)}
                          </p>
                        )}

                        {wrongQ1List.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-slate-800">
                              第1問で落とした仕訳（{wrongQ1List.length}問）
                            </p>
                            <div className="space-y-1.5">
                              {wrongQ1List.map((q) => (
                                <div key={q.id} className="rounded-lg bg-white border border-slate-200 p-2 space-y-0.5">
                                  <p className="font-medium text-slate-900">
                                    {q.topic}：{q.prompt.slice(0, 42)}
                                    {q.prompt.length > 42 ? '…' : ''}
                                  </p>
                                  <p className="text-[11px] font-mono tabular-nums text-slate-600">
                                    正答：{q.debit.map((l) => `${l.account} ${formatNumber(l.amount)}`).join('・')} ／{' '}
                                    {q.credit.map((l) => `${l.account} ${formatNumber(l.amount)}`).join('・')}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {(q2MissedBlanks.length > 0 || q3MissedBlanks.length > 0) && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-slate-800">
                              第2・3問で落とした空欄
                            </p>
                            <div className="rounded-lg bg-white border border-slate-200 p-2 space-y-1 text-[11px] text-slate-700">
                              {q2MissedBlanks.map((b) => (
                                <p key={`q2-${b.id}`}>
                                  第2問 {b.label}：
                                  <span className="font-mono tabular-nums font-semibold">
                                    {b.inputType === 'number' ? formatNumber(b.answer) : b.answer}
                                  </span>
                                </p>
                              ))}
                              {q3MissedBlanks.map((b) => (
                                <p key={`q3-${b.id}`}>
                                  第3問 {b.label}：
                                  <span className="font-mono tabular-nums font-semibold">
                                    {b.inputType === 'number' ? formatNumber(b.answer) : b.answer}
                                  </span>
                                </p>
                              ))}
                            </div>
                          </div>
                        )}

                        {ex.wrongQ1Ids === undefined && (
                          <p className="text-[11px] text-slate-500">
                            ※この更新より前の模試記録のため、第1問の誤答詳細は保存されていません。
                          </p>
                        )}

                        {ex.wrongQ1Ids !== undefined && retryQueue.length === 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            全問正解（満点）でした！
                          </p>
                        )}

                        {onRetryMockWrong && retryQueue.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onRetryMockWrong(retryQueue)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-teal-800"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>間違えた問題を解き直す（{retryQueue.length}問）</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Spaced Repetition Review Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">間隔復習スケジュール</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              翌日 → 3日後 → 7日後 → 14日後 → 30日後の周期で定着確認します。
            </p>
          </div>
          {dueItems.length > 0 && (
            <button
              type="button"
              onClick={onStartReview}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-blue-900 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>今すぐ復習（{dueItems.length}件）</span>
            </button>
          )}
        </div>

        {dueItems.length === 0 && upcomingItems.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            誤答した問題や解答した問題がここに自動登録されます。
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5">
              <p className="font-semibold text-amber-900">
                本日期限・期限超過：{dueItems.length}件
              </p>
              <p className="text-amber-800/80 mt-1">
                {dueItems.length > 0
                  ? dueItems
                      .slice(0, 4)
                      .map((i) => `${i.topic}（${i.questionId}）`)
                      .join(' · ')
                  : '本日の復習課題はありません。'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="font-semibold text-slate-800">
                次回以降の予定：{upcomingItems.length}件
              </p>
              <p className="text-slate-600 mt-1">
                {upcomingItems.length > 0
                  ? upcomingItems
                      .slice(0, 4)
                      .map((i) => `${formatDate(i.nextReviewAt)} ${i.topic}`)
                      .join(' · ')
                  : '予定されている問題はありません。'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Settings & JSON Backup / Restore */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">設定とバックアップ（JSON）</h2>

        <label className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-900">効果音・バイブレーション</p>
            <p className="text-xs text-slate-500 mt-0.5">
              正解・不正解・カード獲得・電卓転記時に軽い音と振動を鳴らします。
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEnabled ?? true}
            onChange={(e) =>
              onUpdateSettings({ ...settings, soundEnabled: e.target.checked })
            }
            className="h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-2 border-b border-slate-100 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-900">模試中は内蔵電卓を隠す</p>
            <p className="text-xs text-slate-500 mt-0.5">
              本番同様に実物の電卓を使って解く練習ができます。
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.hideCalcInExam}
            onChange={(e) =>
              onUpdateSettings({ ...settings, hideCalcInExam: e.target.checked })
            }
            className="h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0"
          />
        </label>

        {backupOverdue && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              ブラウザのデータ消去や端末故障に備え、定期的なJSONバックアップの書き出しをおすすめします。
            </span>
          </div>
        )}

        <p className="text-xs text-slate-500">
          最終バックアップ：
          {settings.lastBackupAt ? formatFullDate(settings.lastBackupAt) : '未実施'}
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            <span>JSONを書き出す</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" />
            <span>JSONから復元</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-medium ml-auto"
            >
              <Trash2 className="w-4 h-4" />
              <span>履歴を消去</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-rose-700 font-medium">本当に全消去しますか？</span>
              <button
                type="button"
                onClick={async () => {
                  await onResetAll();
                  setConfirmReset(false);
                  setFeedback({ type: 'ok', text: '端末内の学習データを消去しました。' });
                }}
                className="px-3 min-h-[38px] rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
              >
                消去
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 min-h-[38px] rounded-lg border border-slate-300 text-xs font-medium text-slate-700"
              >
                キャンセル
              </button>
            </div>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs flex items-start gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-rose-50 text-rose-900 border border-rose-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>
    </div>
  );
};
