import React, { useState } from 'react';
import { Calculator, CheckCircle2, ChevronDown, Plus, Trash2, XCircle } from 'lucide-react';
import type { JournalQuestion, JournalUserAnswer } from '../types';
import { formatNumber, parseNumericInput } from '../utils/scoring';
import { AccountPickerSheet } from './AccountPickerSheet';

const MAX_LINES = 5;

interface Props {
  question: JournalQuestion;
  answer: JournalUserAnswer;
  onChange: (next: JournalUserAnswer) => void;
  mode: 'study' | 'exam';
  graded?: boolean;
  onFocusAmount: (label: string, setter: (value: string) => void) => void;
  onOpenCalc?: () => void;
  showCalcButton?: boolean;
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

  const renderSide = (side: 'debit' | 'credit', title: string) => {
    const lines = answer[side];
    const expected = question[side];

    // Order-independent multiset matching for per-row graded feedback
    const pool = expected.map((e) => ({ ...e, used: false }));
    const rowMatched: boolean[] = lines.map((line) => {
      if (!graded) return false;
      const amt = parseNumericInput(line.amount);
      const acc = line.account.trim();
      if (!acc || amt === null) return false;
      const found = pool.findIndex(
        (p) => !p.used && (p.account === acc || (p.account === '法人税、住民税及び事業税' && acc === '法人税等')) && p.amount === amt
      );
      if (found === -1) return false;
      pool[found].used = true;
      return true;
    });

    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            計 ¥{formatNumber(side === 'debit' ? debitSum : creditSum)}
          </span>
        </div>

        <div className="space-y-2.5">
          {lines.map((line, idx) => {
            const labelText = `${side === 'debit' ? '借方' : '貸方'}${lines.length > 1 ? idx + 1 : ''}`;
            const isEmpty = line.account.trim() === '' && line.amount.trim() === '';
            const isMatched = graded && rowMatched[idx];
            const isWrong = graded && !isEmpty && !rowMatched[idx];
            const canRemove = !graded && lines.length > 1;

            return (
              <div key={`${side}-${idx}`} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    {/* Account selector */}
                    <div className="sm:col-span-7">
                      {mode === 'study' ? (
                        <button
                          type="button"
                          disabled={graded}
                          onClick={() => setPickerTarget({ side, index: idx })}
                          className={`w-full min-h-[46px] px-3 rounded-xl border text-left text-sm flex items-center justify-between transition-colors ${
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
                          <span className="truncate font-medium">
                            {line.account || '勘定科目を選択'}
                          </span>
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                        </button>
                      ) : (
                        <select
                          aria-label={`${labelText} 勘定科目`}
                          disabled={graded}
                          value={line.account}
                          onChange={(e) => updateLine(side, idx, { account: e.target.value })}
                          className="w-full min-h-[42px] px-2.5 rounded border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        >
                          <option value="">（選択してください）</option>
                          {question.accountOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Amount input */}
                    <div className="sm:col-span-5 relative flex items-center">
                      <span className="absolute left-3 text-xs text-slate-400 pointer-events-none select-none">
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
                        className={`w-full min-h-[46px] pl-7 pr-3 font-mono tabular-nums text-right text-sm border focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                          mode === 'exam' ? 'rounded min-h-[42px]' : 'rounded-xl'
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

                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => removeLine(side, idx)}
                      className="min-h-[42px] min-w-[36px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0"
                      aria-label={`${labelText}の行を削除`}
                      title="行を削除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {graded && isMatched && (
                  <div className="text-xs text-emerald-700 flex items-center gap-1.5 px-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>一致</span>
                  </div>
                )}
                {graded && isWrong && (
                  <div className="text-xs text-rose-700 flex items-center gap-1.5 px-1">
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>不一致</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add row button (available uniformly for all questions so line count is never leaked) */}
        {!graded && lines.length < MAX_LINES && (
          <button
            type="button"
            onClick={() => addLine(side)}
            className={`w-full min-h-[38px] border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:text-[#1E3A8A] hover:border-blue-400 hover:bg-blue-50/40 inline-flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'exam' ? 'rounded' : 'rounded-xl'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{title.slice(0, 2)}に行を追加（複合仕訳）</span>
          </button>
        )}

        {/* Missed expected lines in graded mode */}
        {graded && pool.some((p) => !p.used) && (
          <div className="text-xs text-rose-700 bg-rose-50/70 border border-rose-200 rounded-lg px-2.5 py-2 space-y-0.5">
            <span className="font-semibold block">不足・相違のある正答行：</span>
            {pool
              .filter((p) => !p.used)
              .map((p, i) => (
                <div key={i} className="font-mono tabular-nums">
                  {p.account} ¥{formatNumber(p.amount)}
                </div>
              ))}
          </div>
        )}
      </div>
    );
  };

  const balanced = debitSum > 0 && debitSum === creditSum;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {renderSide('debit', '借方（左）')}
        {renderSide('credit', '貸方（右）')}
      </div>

      {/* Study helper footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
        {mode === 'study' ? (
          <div className="text-slate-600 font-mono tabular-nums">
            {debitSum === 0 && creditSum === 0 ? (
              <span className="font-sans text-slate-500">
                複合仕訳の場合は「行を追加」で増やせます
              </span>
            ) : balanced ? (
              <span className="text-emerald-700 font-medium font-sans">
                貸借一致（¥{formatNumber(debitSum)}）
              </span>
            ) : (
              <span className="text-amber-700 font-medium font-sans">
                差額あり：¥{formatNumber(Math.abs(debitSum - creditSum))}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-500">複数行の仕訳は「行を追加」で入力できます</span>
        )}

        {showCalcButton && onOpenCalc && !graded && (
          <button
            type="button"
            onClick={onOpenCalc}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 font-medium min-h-[36px]"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>電卓を開く</span>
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
