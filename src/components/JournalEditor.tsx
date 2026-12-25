import React, { useState } from 'react';
import { Calculator, CheckCircle2, ChevronDown, Plus, Trash2, XCircle } from 'lucide-react';
import type { JournalQuestion, JournalUserAnswer, QuestionFontSize } from '../types';
import { formatNumber, parseNumericInput } from '../utils/scoring';
import { AccountPickerSheet } from './AccountPickerSheet';

const MAX_LINES = 5;

const FONT_SIZE_INPUT: Record<QuestionFontSize, string> = {
  sm: 'text-[10.5px] sm:text-[11px]',
  md: 'text-[11px] sm:text-xs',
  lg: 'text-[13px] sm:text-sm',
};

interface Props {
  question: JournalQuestion;
  answer: JournalUserAnswer;
  onChange: (next: JournalUserAnswer) => void;
  mode: 'study' | 'exam';
  graded?: boolean;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc?: () => void;
  showCalcButton?: boolean;
  fontSize?: QuestionFontSize;
}

export const JournalEditor: React.FC<Props> = ({
  question,
  answer,
  onChange,
  mode,
  graded = false,
  onFocusAmount,
  onOpenCalc,
  showCalcButton = true,
  fontSize = 'md',
}) => {
  const [pickerTarget, setPickerTarget] = useState<{
    side: 'debit' | 'credit';
    index: number;
  } | null>(null);

  const updateLine = (
    side: 'debit' | 'credit',
    index: number,
    patch: Partial<{ account: string; amount: string }>
  ) => {
    if (graded) return;
    const copy = answer[side].map((l, i) => (i === index ? { ...l, ...patch } : l));
    onChange({ ...answer, [side]: copy });
  };

  const addLine = (side: 'debit' | 'credit') => {
    if (graded || answer[side].length >= MAX_LINES) return;
    onChange({
      ...answer,
      [side]: [...answer[side], { account: '', amount: '' }],
    });
  };

  const removeLine = (side: 'debit' | 'credit', index: number) => {
    if (graded || answer[side].length <= 1) return;
    onChange({
      ...answer,
      [side]: answer[side].filter((_, i) => i !== index),
    });
  };

  const debitSum = answer.debit.reduce((s, l) => s + (parseNumericInput(l.amount) ?? 0), 0);
  const creditSum = answer.credit.reduce((s, l) => s + (parseNumericInput(l.amount) ?? 0), 0);

  const buildMatchPool = (side: 'debit' | 'credit') => {
    const lines = answer[side];
    const expected = question[side];
    const pool = expected.map((e) => ({ ...e, used: false }));
    const rowMatched = lines.map((line) => {
      if (!graded) return false;
      const amt = parseNumericInput(line.amount);
      const acc = line.account.trim();
      if (!acc || amt === null) return false;
      const found = pool.findIndex(
        (p) =>
          !p.used &&
          (p.account === acc ||
            (p.account === '法人税、住民税及び事業税' && acc === '法人税等')) &&
          p.amount === amt
      );
      if (found === -1) return false;
      pool[found].used = true;
      return true;
    });
    return { pool, rowMatched };
  };

  const debitMatch = buildMatchPool('debit');
  const creditMatch = buildMatchPool('credit');
  const rowCount = Math.max(answer.debit.length, answer.credit.length);

  const renderCell = (side: 'debit' | 'credit', idx: number) => {
    const line = answer[side][idx];
    if (!line) {
      return <div className="p-1.5 sm:p-2 bg-slate-50/40" />;
    }
    const { rowMatched } = side === 'debit' ? debitMatch : creditMatch;
    const isEmpty = line.account.trim() === '' && line.amount.trim() === '';
    const isMatched = graded && rowMatched[idx];
    const isWrong = graded && !isEmpty && !rowMatched[idx];
    const sideLabel = side === 'debit' ? '借方' : '貸方';
    const labelText = `${sideLabel}${answer[side].length > 1 ? idx + 1 : ''}`;
    const canRemove = !graded && answer[side].length > 1;

    return (
      <div
        className={`p-1.5 sm:p-2 space-y-1 transition-colors ${
          graded
            ? isMatched
              ? 'bg-emerald-50/70'
              : isWrong
              ? 'bg-rose-50/70'
              : 'bg-slate-50/50'
            : 'bg-white'
        }`}
      >
        {/* Account + Amount: stacked tightly on narrow phone so 借方|貸方 fit 50/50 in ONE horizontal row, inline on md+ */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-1 sm:gap-1.5 items-center">
          <div className="md:col-span-7 flex items-center gap-1 min-w-0">
            {mode === 'study' ? (
              <button
                type="button"
                disabled={graded}
                onClick={() => setPickerTarget({ side, index: idx })}
                className={`w-full min-h-[36px] sm:min-h-[40px] px-2 rounded-lg border text-left ${FONT_SIZE_INPUT[fontSize]} flex items-center justify-between gap-1 transition-colors min-w-0 ${
                  graded
                    ? isMatched
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : isWrong
                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                    : line.account
                    ? 'bg-white border-slate-300 text-slate-900 hover:border-blue-500'
                    : 'bg-slate-50 border-dashed border-slate-300 text-slate-500 hover:bg-white'
                }`}
              >
                <span className="truncate font-medium leading-tight">
                  {line.account || '科目を選択'}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
            ) : (
              <select
                aria-label={`${labelText} 勘定科目`}
                disabled={graded}
                value={line.account}
                onChange={(e) => updateLine(side, idx, { account: e.target.value })}
                className={`w-full min-h-[36px] sm:min-h-[40px] px-1.5 rounded border border-slate-300 bg-white ${FONT_SIZE_INPUT[fontSize]} text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600`}
              >
                <option value="">（科目）</option>
                {question.accountOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {canRemove && (
              <button
                type="button"
                onClick={() => removeLine(side, idx)}
                className="min-h-[34px] min-w-[26px] rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0"
                aria-label={`${labelText}の行を削除`}
                title="行を削除"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-5 relative flex items-center">
            <span className="absolute left-2 text-[10px] sm:text-xs text-slate-400 pointer-events-none select-none">
              ¥
            </span>
            <input
              type="text"
              inputMode="numeric"
              disabled={graded}
              aria-label={`${labelText} 金額`}
              value={line.amount}
              placeholder="金額"
              onFocus={() =>
                onFocusAmount(`${labelText} 金額`, (val) =>
                  updateLine(side, idx, { amount: val })
                )
              }
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9,]/g, '');
                updateLine(side, idx, { amount: raw });
              }}
              className={`w-full min-h-[34px] sm:min-h-[40px] pl-5 pr-2 font-mono tabular-nums text-right ${FONT_SIZE_INPUT[fontSize]} border focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                mode === 'exam' ? 'rounded' : 'rounded-lg'
              } ${
                graded
                  ? isMatched
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : isWrong
                    ? 'bg-rose-50 border-rose-300 text-rose-950'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>
        </div>

        {graded && isMatched && (
          <div className="text-[10px] sm:text-xs text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>一致</span>
          </div>
        )}
        {graded && isWrong && (
          <div className="text-[10px] sm:text-xs text-rose-700 flex items-center gap-1">
            <XCircle className="w-3 h-3 shrink-0" />
            <span>不一致</span>
          </div>
        )}
      </div>
    );
  };

  const balanced = debitSum > 0 && debitSum === creditSum;

  return (
    <div className="space-y-2.5">
      {/* Classic 50/50 Side-by-Side T-Account Journal Frame */}
      <div
        className={`border border-slate-300 overflow-hidden bg-white ${
          mode === 'exam' ? 'rounded' : 'rounded-xl'
        }`}
      >
        {/* Header Row: 借方 | 貸方 */}
        <div className="grid grid-cols-2 divide-x divide-slate-300 bg-slate-100 border-b border-slate-300 text-[11px] sm:text-xs">
          <div className="px-2 py-1.5 flex items-center justify-between gap-1 font-semibold text-slate-800">
            <span>借方</span>
            <span className="font-mono tabular-nums text-[10px] sm:text-xs text-slate-600 truncate">
              ¥{formatNumber(debitSum)}
            </span>
          </div>
          <div className="px-2 py-1.5 flex items-center justify-between gap-1 font-semibold text-slate-800">
            <span>貸方</span>
            <span className="font-mono tabular-nums text-[10px] sm:text-xs text-slate-600 truncate">
              ¥{formatNumber(creditSum)}
            </span>
          </div>
        </div>

        {/* Dynamic Paired Rows (ALWAYS 50/50 left=debit | right=credit) */}
        <div className="divide-y divide-slate-200">
          {Array.from({ length: rowCount }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-2 divide-x divide-slate-300">
              {renderCell('debit', idx)}
              {renderCell('credit', idx)}
            </div>
          ))}
        </div>

        {/* Add row controls per side */}
        {!graded && (
          <div className="grid grid-cols-2 divide-x divide-slate-300 border-t border-slate-200 bg-slate-50/70">
            <button
              type="button"
              disabled={answer.debit.length >= MAX_LINES}
              onClick={() => addLine('debit')}
              className="min-h-[34px] text-[11px] font-medium text-slate-600 hover:text-[#1E3A8A] hover:bg-blue-50/50 inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>借方 行追加</span>
            </button>
            <button
              type="button"
              disabled={answer.credit.length >= MAX_LINES}
              onClick={() => addLine('credit')}
              className="min-h-[34px] text-[11px] font-medium text-slate-600 hover:text-[#1E3A8A] hover:bg-blue-50/50 inline-flex items-center justify-center gap-1 disabled:opacity-35 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>貸方 行追加</span>
            </button>
          </div>
        )}

        {/* Missed expected lines on error */}
        {graded &&
          (debitMatch.pool.some((p) => !p.used) || creditMatch.pool.some((p) => !p.used)) && (
            <div className="grid grid-cols-2 divide-x divide-rose-200 border-t border-rose-200 bg-rose-50/70 text-[10px] sm:text-xs text-rose-800">
              <div className="p-2 space-y-0.5">
                {debitMatch.pool
                  .filter((p) => !p.used)
                  .map((p, i) => (
                    <div key={i} className="font-mono tabular-nums">
                      不足: {p.account} {formatNumber(p.amount)}
                    </div>
                  ))}
              </div>
              <div className="p-2 space-y-0.5">
                {creditMatch.pool
                  .filter((p) => !p.used)
                  .map((p, i) => (
                    <div key={i} className="font-mono tabular-nums">
                      不足: {p.account} {formatNumber(p.amount)}
                    </div>
                  ))}
              </div>
            </div>
          )}
      </div>

      {/* Compact status & calc utility strip */}
      <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        {mode === 'study' ? (
          <span className="font-mono tabular-nums">
            {debitSum === 0 && creditSum === 0 ? (
              <span className="font-sans text-slate-500">複合仕訳は「行追加」で増減</span>
            ) : balanced ? (
              <span className="text-emerald-700 font-medium font-sans">
                貸借一致 ¥{formatNumber(debitSum)}
              </span>
            ) : (
              <span className="text-amber-700 font-medium font-sans">
                差額 ¥{formatNumber(Math.abs(debitSum - creditSum))}
              </span>
            )}
          </span>
        ) : (
          <span className="text-slate-500">複合仕訳は「行追加」</span>
        )}

        {showCalcButton && onOpenCalc && !graded && (
          <button
            type="button"
            onClick={onOpenCalc}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium min-h-[32px] whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>電卓</span>
          </button>
        )}
      </div>

      {mode === 'study' && (
        <AccountPickerSheet
          open={pickerTarget !== null}
          onClose={() => setPickerTarget(null)}
          title={
            pickerTarget
              ? `${pickerTarget.side === 'debit' ? '借方' : '貸方'}${
                  answer[pickerTarget.side].length > 1 ? pickerTarget.index + 1 : ''
                }の勘定科目`
              : '勘定科目'
          }
          currentValue={
            pickerTarget ? answer[pickerTarget.side][pickerTarget.index]?.account ?? '' : ''
          }
          recommendedOptions={question.accountOptions}
          onSelect={(acc) => {
            if (pickerTarget) updateLine(pickerTarget.side, pickerTarget.index, { account: acc });
          }}
        />
      )}
    </div>
  );
};
