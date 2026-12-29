import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Maximize2,
  Minimize2,
  Table2,
  Target,
  XCircle,
} from 'lucide-react';
import type { QuestionFontSize, TableBlank, TableUnit, TableUserAnswer } from '../types';
import { formatNumber } from '../utils/scoring';

interface TBEntry {
  account: string;
  amount: number;
}

function parseTBLine(line: string, prefix: string): TBEntry[] | null {
  if (!line.startsWith(prefix)) return null;
  const body = line
    .slice(prefix.length)
    .trim()
    .replace(/（計[0-9,]+）\s*$/, '')
    .trim();
  if (!body) return null;
  const items: TBEntry[] = [];
  for (const raw of body.split('/')) {
    const token = raw.trim();
    if (!token) continue;
    const m = token.match(/^(.+?)\s*([0-9,]+)(（[^）]+）)?$/);
    if (!m) return null;
    const amount = Number(m[2].replace(/,/g, ''));
    if (Number.isNaN(amount)) return null;
    items.push({ account: `${m[1].trim()}${m[3] ?? ''}`, amount });
  }
  return items.length > 0 ? items : null;
}

function extractPreTrialBalance(notes?: string[]): {
  debit: TBEntry[];
  credit: TBEntry[];
  remaining: string[];
} | null {
  if (!notes || notes.length === 0) return null;
  let debit: TBEntry[] | null = null;
  let credit: TBEntry[] | null = null;
  const remaining: string[] = [];

  for (const line of notes) {
    if (!debit && line.startsWith('整理前借方:')) {
      const parsed = parseTBLine(line, '整理前借方:');
      if (parsed) {
        debit = parsed;
        continue;
      }
    }
    if (!credit && line.startsWith('整理前貸方:')) {
      const parsed = parseTBLine(line, '整理前貸方:');
      if (parsed) {
        credit = parsed;
        continue;
      }
    }
    remaining.push(line);
  }

  if (!debit || !credit) return null;
  return { debit, credit, remaining };
}

interface Props {
  unit: TableUnit;
  answer: TableUserAnswer;
  onChange: (next: TableUserAnswer) => void;
  mode: 'study' | 'exam';
  graded?: boolean;
  fontSize?: QuestionFontSize;
  blankResults?: Record<string, { isCorrect: boolean; expected: string | number; userValue: string }>;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc?: () => void;
  showCalcButton?: boolean;
}

const NOTES_FONT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-[11px] leading-relaxed',
  md: 'text-xs leading-relaxed',
  lg: 'text-sm leading-relaxed',
};

const BLANK_TITLE_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-sm font-semibold text-slate-900',
  md: 'text-base font-semibold text-slate-900',
  lg: 'text-lg font-semibold text-slate-900',
};

const BLANK_PROMPT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-xs text-slate-600 mt-1',
  md: 'text-sm text-slate-600 mt-1',
  lg: 'text-base text-slate-600 mt-1',
};

const TABLE_FONT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'text-[11px] sm:text-xs',
  md: 'text-xs sm:text-sm',
  lg: 'text-sm sm:text-base',
};

const COMPACT_INPUT_CLASS: Record<QuestionFontSize, string> = {
  sm: 'min-h-[34px] px-2 text-[11px] rounded',
  md: 'min-h-[36px] px-2 text-xs rounded',
  lg: 'min-h-[42px] px-2.5 text-sm rounded',
};

interface FitScaleBoxProps {
  fit: boolean;
  measureKey: string;
  onScaleChange?: (scale: number, overflows: boolean, fitRatio: number) => void;
  className?: string;
  children: React.ReactNode;
}

const FitScaleBox: React.FC<FitScaleBoxProps> = ({
  fit,
  measureKey,
  onScaleChange,
  className = '',
  children,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const cbRef = useRef(onScaleChange);
  cbRef.current = onScaleChange;

  const [metrics, setMetrics] = useState<{ scale: number; scaledH: number; overflows: boolean }>({
    scale: 1,
    scaledH: 0,
    overflows: false,
  });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    if (fit) {
      outer.scrollLeft = 0;
      outer.scrollTop = 0;
    }
  }, [fit, measureKey]);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const measure = () => {
      if (fit) {
        outer.scrollLeft = 0;
        outer.scrollTop = 0;
      }
      const outerW = outer.clientWidth;
      const naturalW = inner.scrollWidth;
      const naturalH = inner.offsetHeight;
      if (outerW <= 0 || naturalW <= 0) return;
      const overflows = naturalW > outerW + 2;
      const fitRatio = overflows ? Math.max(0.25, outerW / naturalW) : 1;
      const scale = fit && overflows ? fitRatio : 1;
      const scaledH = Math.ceil(naturalH * scale);
      setMetrics((prev) =>
        Math.abs(prev.scale - scale) < 0.005 &&
        prev.scaledH === scaledH &&
        prev.overflows === overflows
          ? prev
          : { scale, scaledH, overflows }
      );
      cbRef.current?.(scale, overflows, fitRatio);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [fit, measureKey]);

  const isScaled = fit && metrics.overflows && metrics.scale < 0.995;

  return (
    <div
      ref={outerRef}
      className={`${isScaled ? 'overflow-hidden box-content' : 'overflow-x-auto'} ${className}`}
      style={isScaled && metrics.scaledH > 0 ? { height: `${metrics.scaledH}px` } : undefined}
    >
      <div
        ref={innerRef}
        className={isScaled ? 'w-max min-w-full origin-top-left' : 'w-max min-w-full'}
        style={isScaled ? { transform: `scale(${metrics.scale})` } : undefined}
      >
        {children}
      </div>
    </div>
  );
};

export const TableUnitView: React.FC<Props> = ({
  unit,
  answer,
  onChange,
  mode,
  graded = false,
  fontSize = 'md',
  blankResults,
  onFocusAmount,
  onOpenCalc,
  showCalcButton = true,
}) => {
  // Start with full table view so users can see the whole problem first (switchable to single blank focus)
  const [viewMode, setViewMode] = useState<'single' | 'table'>('table');
  const [activeIndex, setActiveIndex] = useState(0);
  const [tbOpen, setTbOpen] = useState(true);
  const [mainFitState, setMainFitState] = useState<{ unitId: string; fit: boolean }>({
    unitId: unit.id,
    fit: true,
  });
  const fitToScreen = mainFitState.unitId === unit.id ? mainFitState.fit : true;
  const mainAutoAppliedRef = useRef<string | null>(null);
  const [tableScaleInfo, setTableScaleInfo] = useState<{ scale: number; overflows: boolean }>({
    scale: 1,
    overflows: false,
  });

  const [tbFitState, setTbFitState] = useState<{ unitId: string; fit: boolean }>({
    unitId: unit.id,
    fit: true,
  });
  const tbFit = tbFitState.unitId === unit.id ? tbFitState.fit : true;
  const tbAutoAppliedRef = useRef<string | null>(null);
  const [tbScaleInfo, setTbScaleInfo] = useState<{ scale: number; overflows: boolean }>({
    scale: 1,
    overflows: false,
  });

  const preTB = useMemo(() => extractPreTrialBalance(unit.notes), [unit.notes]);
  const tbRowCount = preTB ? Math.max(preTB.debit.length, preTB.credit.length) : 0;
  const tbDebitTotal = preTB ? preTB.debit.reduce((s, e) => s + e.amount, 0) : 0;
  const tbCreditTotal = preTB ? preTB.credit.reduce((s, e) => s + e.amount, 0) : 0;

  const safeIdx = Math.min(activeIndex, Math.max(0, unit.blanks.length - 1));
  const activeBlank: TableBlank | undefined = unit.blanks[safeIdx];

  const updateBlank = (blankId: string, val: string) => {
    if (graded) return;
    onChange({
      blanks: {
        ...answer.blanks,
        [blankId]: val,
      },
    });
  };

  const getBlankById = (id: string) => unit.blanks.find((b) => b.id === id);

  const renderInput = (blank: TableBlank, compact: boolean) => {
    const val = answer.blanks[blank.id] ?? '';
    const res = graded && blankResults ? blankResults[blank.id] : undefined;
    const baseBorder = res
      ? res.isCorrect
        ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
        : 'border-rose-400 bg-rose-50 text-rose-950'
      : 'border-blue-300 bg-blue-50/40 text-slate-900 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20';

    if (blank.inputType === 'select') {
      return (
        <select
          disabled={graded}
          aria-label={blank.label}
          value={val}
          onChange={(e) => updateBlank(blank.id, e.target.value)}
          className={`w-full border font-medium focus:outline-none ${baseBorder} ${
            compact
              ? COMPACT_INPUT_CLASS[fontSize]
              : fontSize === 'lg'
              ? 'min-h-[54px] px-3.5 text-base rounded-xl'
              : fontSize === 'sm'
              ? 'min-h-[44px] px-3 text-xs rounded-xl'
              : 'min-h-[48px] px-3 text-sm rounded-xl'
          }`}
        >
          <option value="">選択してください</option>
          {(blank.options ?? []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    return (
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          disabled={graded}
          aria-label={blank.label}
          value={val}
          placeholder={compact ? '入力' : '数値を入力'}
          onFocus={() =>
            onFocusAmount(blank.label, (v) => updateBlank(blank.id, v))
          }
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9,-]/g, '');
            updateBlank(blank.id, raw);
          }}
          className={`w-full border font-mono tabular-nums text-right focus:outline-none ${baseBorder} ${
            compact
              ? `${COMPACT_INPUT_CLASS[fontSize]} min-w-[92px]`
              : fontSize === 'lg'
              ? 'min-h-[54px] pl-4 pr-10 text-xl font-semibold rounded-xl'
              : fontSize === 'sm'
              ? 'min-h-[46px] pl-3.5 pr-10 text-base font-semibold rounded-xl'
              : 'min-h-[50px] pl-4 pr-10 text-lg font-semibold rounded-xl'
          }`}
        />
        {!compact && blank.unit && (
          <span className="absolute right-3.5 text-sm text-slate-500 pointer-events-none">
            {blank.unit}
          </span>
        )}
      </div>
    );
  };

  const answeredCount = unit.blanks.filter((b) => (answer.blanks[b.id] ?? '').trim() !== '').length;

  return (
    <div className="space-y-4">
      {/* Structured Pre-Closing Trial Balance (when present in notes) */}
      {preTB && (
        <div
          className={`border overflow-hidden ${
            mode === 'exam'
              ? 'bg-white border-slate-300 rounded'
              : 'bg-white border-slate-200 rounded-xl'
          }`}
        >
          <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setTbOpen((v) => !v)}
              className="flex-1 flex items-center justify-between gap-2 text-left min-h-[28px] hover:opacity-80 transition-opacity"
            >
              <span className="text-xs font-semibold text-slate-800">
                決算整理前残高試算表（借方・貸方）
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <span>{tbOpen ? '閉じる' : '開く'}</span>
                {tbOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>
            {tbOpen && tbScaleInfo.overflows && (
              <button
                type="button"
                onClick={() =>
                  setTbFitState((prev) => ({
                    unitId: unit.id,
                    fit: prev.unitId === unit.id ? !prev.fit : false,
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {tbFit ? (
                  <>
                    <Maximize2 className="w-3 h-3" />
                    <span>原寸</span>
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-3 h-3" />
                    <span>全体</span>
                  </>
                )}
              </button>
            )}
          </div>
          {tbOpen && (
            <FitScaleBox
              fit={tbFit}
              measureKey={`tb-${unit.id}-${fontSize}-${tbOpen ? 1 : 0}`}
              onScaleChange={(scale, overflows, fitRatio) => {
                setTbScaleInfo({ scale, overflows });
                if (tbAutoAppliedRef.current !== unit.id) {
                  tbAutoAppliedRef.current = unit.id;
                  if (overflows && fitRatio < 0.5) {
                    setTbFitState({ unitId: unit.id, fit: false });
                  }
                }
              }}
              className="border-t border-slate-200"
            >
              <table className={`w-full border-collapse ${TABLE_FONT_CLASS[fontSize]}`}>
                <thead>
                  <tr className="bg-slate-50/70 text-slate-600">
                    <th className="px-2.5 py-1.5 text-left font-semibold border-b border-r border-slate-200 whitespace-nowrap">
                      借方科目
                    </th>
                    <th className="px-2.5 py-1.5 text-right font-semibold border-b border-r border-slate-300 whitespace-nowrap">
                      金額
                    </th>
                    <th className="px-2.5 py-1.5 text-left font-semibold border-b border-r border-slate-200 whitespace-nowrap">
                      貸方科目
                    </th>
                    <th className="px-2.5 py-1.5 text-right font-semibold border-b border-slate-200 whitespace-nowrap">
                      金額
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: tbRowCount }).map((_, i) => {
                    const d = preTB.debit[i];
                    const c = preTB.credit[i];
                    return (
                      <tr key={i} className="border-b border-slate-100 last:border-b-0">
                        <td className="px-2.5 py-1 text-slate-800 border-r border-slate-200 whitespace-nowrap">
                          {d?.account ?? ''}
                        </td>
                        <td className="px-2.5 py-1 text-right font-mono tabular-nums text-slate-800 border-r border-slate-300 whitespace-nowrap">
                          {d ? formatNumber(d.amount) : ''}
                        </td>
                        <td className="px-2.5 py-1 text-slate-800 border-r border-slate-200 whitespace-nowrap">
                          {c?.account ?? ''}
                        </td>
                        <td className="px-2.5 py-1 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {c ? formatNumber(c.amount) : ''}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-slate-50 border-t border-slate-300 font-semibold text-slate-900">
                    <td className="px-2.5 py-1.5 border-r border-slate-200">合計</td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums border-r border-slate-300">
                      {formatNumber(tbDebitTotal)}
                    </td>
                    <td className="px-2.5 py-1.5 border-r border-slate-200">合計</td>
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                      {formatNumber(tbCreditTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </FitScaleBox>
          )}
        </div>
      )}

      {/* Reference notes / 決算整理事項 */}
      {(() => {
        const displayNotes = preTB ? preTB.remaining : unit.notes ?? [];
        if (displayNotes.length === 0) return null;
        return (
          <div
            className={`p-3.5 border ${NOTES_FONT_CLASS[fontSize]} space-y-1 ${
              mode === 'exam'
                ? 'bg-slate-50 border-slate-300 rounded'
                : 'bg-slate-50 border-slate-200 rounded-xl'
            }`}
          >
            <p className="font-semibold text-slate-800 mb-1">
              {preTB ? '決算整理事項' : '資料・決算整理事項'}
            </p>
            {displayNotes.map((line, i) => (
              <p key={i} className="text-slate-700">
                {line}
              </p>
            ))}
          </div>
        );
      })()}

      {/* Mode toggle bar in Study Mode when multiple blanks */}
      {mode === 'study' && unit.blanks.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>表全体を見る</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] whitespace-nowrap shrink-0 ${
                viewMode === 'single'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>空欄単位</span>
            </button>
          </div>

          <span className="text-xs font-mono tabular-nums text-slate-500">
            入力済 {answeredCount} / {unit.blanks.length}
          </span>
        </div>
      )}

      {/* Single Blank Focus Mode (Study Mode) */}
      {viewMode === 'single' && activeBlank && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              空欄 {safeIdx + 1} / {unit.blanks.length}
            </span>
            <span className="font-mono tabular-nums">{activeBlank.points}点</span>
          </div>

          <div>
            <h4 className={BLANK_TITLE_CLASS[fontSize]}>{activeBlank.label}</h4>
            <p className={BLANK_PROMPT_CLASS[fontSize]}>{activeBlank.prompt}</p>
          </div>

          {renderInput(activeBlank, false)}

          {graded && blankResults && blankResults[activeBlank.id] && (
            <div
              className={`p-3 rounded-xl ${NOTES_FONT_CLASS[fontSize]} space-y-1 ${
                blankResults[activeBlank.id].isCorrect
                  ? 'bg-emerald-50 text-emerald-900'
                  : 'bg-rose-50 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {blankResults[activeBlank.id].isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>正解</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>
                      不正解（正解：
                      {activeBlank.inputType === 'number'
                        ? `${formatNumber(blankResults[activeBlank.id].expected)}${activeBlank.unit ?? ''}`
                        : String(blankResults[activeBlank.id].expected)}
                      ）
                    </span>
                  </>
                )}
              </div>
              <p className="leading-relaxed">{activeBlank.explanation}</p>
            </div>
          )}

          {showCalcButton && onOpenCalc && !graded && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onOpenCalc}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium text-xs min-h-[32px] whitespace-nowrap shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>電卓</span>
              </button>
            </div>
          )}

          {/* Prev / Next blank buttons */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3 min-h-[42px] rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>前の空欄</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-xl border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Table2 className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>表に戻る</span>
            </button>

            <button
              type="button"
              disabled={safeIdx >= unit.blanks.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(unit.blanks.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-3 min-h-[42px] rounded-xl bg-[#1E3A8A] text-white text-xs font-medium hover:bg-blue-900 disabled:opacity-40"
            >
              <span>次の空欄</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Table View */}
      {viewMode === 'table' && (
        <div className="space-y-2">
          {(tableScaleInfo.overflows || fitToScreen) && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500">
                {fitToScreen && tableScaleInfo.overflows
                  ? `全体を表示中（縮小 ${Math.round(tableScaleInfo.scale * 100)}%）`
                  : tableScaleInfo.overflows
                  ? '横スクロールで表全体を確認できます'
                  : ''}
              </span>
              {tableScaleInfo.overflows && (
                <button
                  type="button"
                  onClick={() =>
                    setMainFitState((prev) => ({
                      unitId: unit.id,
                      fit: prev.unitId === unit.id ? !prev.fit : false,
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    fitToScreen
                      ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      : 'border-[#0F766E] bg-teal-50 text-[#0F766E] hover:bg-teal-100'
                  }`}
                >
                  {fitToScreen ? (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>原寸スクロール</span>
                    </>
                  ) : (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>全体を表示（縮小）</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          <FitScaleBox
            fit={fitToScreen}
            measureKey={`main-${unit.id}-${fontSize}-${graded ? 1 : 0}-${viewMode}`}
            onScaleChange={(scale, overflows, fitRatio) => {
              setTableScaleInfo({ scale, overflows });
              if (mainAutoAppliedRef.current !== unit.id) {
                mainAutoAppliedRef.current = unit.id;
                if (overflows && fitRatio < 0.5) {
                  setMainFitState({ unitId: unit.id, fit: false });
                }
              }
            }}
            className="rounded-xl border border-slate-300 bg-white"
          >
            <table className={`w-full border-collapse ${TABLE_FONT_CLASS[fontSize]}`}>
              <thead>
                <tr className={mode === 'exam' ? 'bg-slate-100' : 'bg-slate-50'}>
                  {unit.columns.map((col, idx) => (
                    <th
                      key={idx}
                      style={{ minWidth: col.width }}
                      className={`px-2.5 py-2.5 font-semibold text-slate-700 border-b border-r last:border-r-0 border-slate-300 whitespace-nowrap ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      }`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {unit.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={
                      row.highlight === 'header'
                        ? 'bg-slate-200/80 border-t-2 border-b border-slate-400 text-slate-900'
                        : row.highlight === 'total'
                        ? 'bg-blue-50/50 border-t-2 border-slate-400'
                        : row.highlight === 'subtotal'
                        ? 'bg-slate-50 border-t border-slate-300'
                        : 'border-b border-slate-200 last:border-b-0'
                    }
                  >
                    {row.cells.map((cell, cIdx) => {
                      if (cell.blankId) {
                        const blank = getBlankById(cell.blankId);
                        if (!blank) return <td key={cIdx} />;
                        const blankIdx = unit.blanks.findIndex((b) => b.id === blank.id);
                        const res = graded && blankResults ? blankResults[blank.id] : undefined;
                        return (
                          <td
                            key={cIdx}
                            colSpan={cell.colSpan}
                            className="p-1.5 border-r last:border-r-0 border-slate-200 align-middle"
                          >
                            {mode === 'study' && unit.blanks.length > 1 && !graded ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveIndex(blankIdx);
                                  setViewMode('single');
                                }}
                                className={`w-full min-h-[38px] px-2.5 rounded-lg border text-right font-mono tabular-nums text-xs transition-colors flex items-center justify-between gap-2 ${
                                  (answer.blanks[blank.id] ?? '').trim() !== ''
                                    ? 'bg-blue-50 border-blue-400 text-blue-950 font-semibold'
                                    : 'bg-white border-dashed border-blue-400 text-blue-700 hover:bg-blue-50/60'
                                }`}
                              >
                                <span className="font-sans text-[11px] text-slate-500 truncate">
                                  {blank.label.split(' ')[0]}
                                </span>
                                <span>
                                  {(answer.blanks[blank.id] ?? '').trim() !== ''
                                    ? blank.inputType === 'number'
                                      ? formatNumber(answer.blanks[blank.id])
                                      : answer.blanks[blank.id]
                                    : '入力'}
                                </span>
                              </button>
                            ) : (
                              <div className="space-y-1">
                                {renderInput(blank, true)}
                                {res && !res.isCorrect && (
                                  <div className="text-[11px] text-rose-700 text-right font-mono tabular-nums">
                                    正:{' '}
                                    {blank.inputType === 'number'
                                      ? formatNumber(res.expected)
                                      : String(res.expected)}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      }

                      const isLongProse =
                        typeof cell.text === 'string' &&
                        cell.text.length >= 14 &&
                        cell.align !== 'right';
                      return (
                        <td
                          key={cIdx}
                          colSpan={cell.colSpan}
                          className={`px-2.5 py-2 border-r last:border-r-0 border-slate-200 ${
                            isLongProse
                              ? 'whitespace-normal min-w-[160px] max-w-[260px] leading-snug'
                              : 'whitespace-nowrap'
                          } ${
                            cell.align === 'right'
                              ? 'text-right font-mono tabular-nums'
                              : cell.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                          } ${cell.bold ? 'font-semibold text-slate-900' : 'text-slate-800'} ${
                            cell.muted ? 'text-slate-400' : ''
                          }`}
                        >
                          {cell.text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </FitScaleBox>

          <div className="flex items-center justify-between gap-2">
            {mode === 'study' && unit.blanks.length > 1 && !graded ? (
              <p className="text-xs text-slate-500">
                表中の空欄をタップすると、入力値を保持したまま空欄単位の拡大画面へ戻ります。
              </p>
            ) : (
              <span />
            )}
            {showCalcButton && onOpenCalc && !graded && (
              <button
                type="button"
                onClick={onOpenCalc}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium text-xs min-h-[32px] whitespace-nowrap shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>電卓</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
