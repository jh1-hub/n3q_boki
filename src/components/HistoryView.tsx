import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  AttemptRecord,
  BackupPayload,
  CardOwnedRecord,
  MockExamRecord,
  ReviewItem,
} from '../types';
import { buildBackupPayload, validateAndParseBackup } from '../utils/db';
import { computeSectionAccuracy, getSectionLabel } from '../utils/studyEngine';

interface Props {
  attempts: AttemptRecord[];
  reviewQueue: ReviewItem[];
  mockExams: MockExamRecord[];
  settings: AppSettings;
  cardCollection: Record<string, CardOwnedRecord>;
  onUpdateSettings: (next: AppSettings) => void;
  onStartReview: () => void;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onResetAll: () => Promise<void>;
}

export const HistoryView: React.FC<Props> = ({
  attempts,
  reviewQueue,
  mockExams,
  settings,
  cardCollection,
  onUpdateSettings,
  onStartReview,
  onRestoreBackup,
  onResetAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const now = Date.now();
  const dueItems = reviewQueue
    .filter((r) => r.nextReviewAt <= now)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  const upcomingItems = reviewQueue
    .filter((r) => r.nextReviewAt > now)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);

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
    const dateStr = new Date().toISOString().slice(0, 10);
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

  return (
    <div className="space-y-6 fade-in-fast">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">学習履歴・復習・データ管理</h1>
          <p className="text-xs text-slate-500 mt-1">
            累計解答 {attempts.length}回 · 模試受験 {mockExams.length}回 · 端末内自動保存
          </p>
        </div>
      </div>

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
              <div key={sec} className="space-y-2 pb-3 md:pb-0 border-b md:border-b-0 border-slate-100 last:border-b-0">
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
                      <text
                        x={x}
                        y="179"
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748B"
                      >
                        {formatDate(d.completedAt)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {mockExams.slice(0, 6).map((ex) => (
                <div key={ex.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{ex.title}</p>
                    <p className="text-slate-500 mt-0.5">
                      {formatFullDate(ex.completedAt)} · 第1問 {ex.q1Score}/45 · 第2問 {ex.q2Score}/25 · 第3問 {ex.q3Score}/30
                    </p>
                  </div>
                  <div className="text-right shrink-0">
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
                </div>
              ))}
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

        {reviewQueue.length === 0 ? (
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
