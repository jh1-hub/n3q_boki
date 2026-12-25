import React from 'react';
import { ArrowDownLeft, Delete, Maximize2, Minimize2, X } from 'lucide-react';
import type { CalcState } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  state: CalcState;
  setState: React.Dispatch<React.SetStateAction<CalcState>>;
  canPaste: boolean;
  pasteLabel?: string;
  onPaste: (value: string) => void;
}

const MAX_DIGITS = 12;

function roundCalc(num: number): number {
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 1e8) / 1e8;
}

function formatDisplay(raw: string): string {
  if (raw === 'Error') return 'エラー';
  const isNeg = raw.startsWith('-');
  const abs = isNeg ? raw.slice(1) : raw;
  const [intPart, decPart] = abs.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (isNeg ? '-' : '') + formattedInt + (decPart !== undefined ? '.' + decPart : '');
}

function evaluateOp(a: number, b: number, op: '+' | '-' | '×' | '÷'): number | null {
  if (op === '+') return roundCalc(a + b);
  if (op === '-') return roundCalc(a - b);
  if (op === '×') return roundCalc(a * b);
  if (op === '÷') {
    if (b === 0) return null;
    return roundCalc(a / b);
  }
  return b;
}

export const INITIAL_CALC_STATE: CalcState = {
  display: '0',
  accumulator: null,
  pendingOp: null,
  resetOnNextDigit: false,
  memory: 0,
  expression: '',
  expanded: false,
};

export const CalculatorOverlay: React.FC<Props> = ({
  open,
  onClose,
  state,
  setState,
  canPaste,
  pasteLabel,
  onPaste,
}) => {
  if (!open) return null;

  const pushDigit = (d: string) => {
    setState((prev) => {
      if (prev.display === 'Error' || prev.resetOnNextDigit) {
        if (d === '00' || d === '0') {
          return { ...prev, display: '0', resetOnNextDigit: false };
        }
        return { ...prev, display: d, resetOnNextDigit: false };
      }
      if (prev.display.replace(/[^0-9]/g, '').length >= MAX_DIGITS) return prev;
      if (prev.display === '0') {
        if (d === '0' || d === '00') return prev;
        return { ...prev, display: d };
      }
      return { ...prev, display: prev.display + d };
    });
  };

  const pushDecimal = () => {
    setState((prev) => {
      if (prev.display === 'Error' || prev.resetOnNextDigit) {
        return { ...prev, display: '0.', resetOnNextDigit: false };
      }
      if (prev.display.includes('.')) return prev;
      return { ...prev, display: prev.display + '.' };
    });
  };

  const handleBackspace = () => {
    setState((prev) => {
      if (prev.display === 'Error' || prev.resetOnNextDigit) {
        return { ...prev, display: '0', resetOnNextDigit: false };
      }
      if (prev.display.length <= 1 || (prev.display.length === 2 && prev.display.startsWith('-'))) {
        return { ...prev, display: '0' };
      }
      return { ...prev, display: prev.display.slice(0, -1) };
    });
  };

  const handleToggleSign = () => {
    setState((prev) => {
      if (prev.display === '0' || prev.display === 'Error') return prev;
      const next = prev.display.startsWith('-') ? prev.display.slice(1) : '-' + prev.display;
      return { ...prev, display: next };
    });
  };

  const handleClearEntry = () => {
    setState((prev) => ({
      ...prev,
      display: '0',
      resetOnNextDigit: false,
    }));
  };

  const handleAllClear = () => {
    setState((prev) => ({
      ...INITIAL_CALC_STATE,
      memory: prev.memory,
      expanded: prev.expanded,
    }));
  };

  const handleOp = (op: '+' | '-' | '×' | '÷') => {
    setState((prev) => {
      const current = prev.display === 'Error' ? 0 : Number(prev.display);
      if (prev.accumulator !== null && prev.pendingOp && !prev.resetOnNextDigit) {
        const res = evaluateOp(prev.accumulator, current, prev.pendingOp);
        if (res === null) {
          return {
            ...prev,
            display: 'Error',
            accumulator: null,
            pendingOp: null,
            resetOnNextDigit: true,
            expression: '0で割ることはできません',
          };
        }
        return {
          ...prev,
          display: String(res),
          accumulator: res,
          pendingOp: op,
          resetOnNextDigit: true,
          expression: `${formatDisplay(String(res))} ${op}`,
        };
      }
      return {
        ...prev,
        accumulator: current,
        pendingOp: op,
        resetOnNextDigit: true,
        expression: `${formatDisplay(String(current))} ${op}`,
      };
    });
  };

  const handleEquals = () => {
    setState((prev) => {
      if (prev.accumulator === null || !prev.pendingOp) return prev;
      const current = prev.display === 'Error' ? 0 : Number(prev.display);
      const res = evaluateOp(prev.accumulator, current, prev.pendingOp);
      if (res === null) {
        return {
          ...prev,
          display: 'Error',
          accumulator: null,
          pendingOp: null,
          resetOnNextDigit: true,
          expression: '0で割ることはできません',
        };
      }
      return {
        ...prev,
        display: String(res),
        accumulator: null,
        pendingOp: null,
        resetOnNextDigit: true,
        expression: `${formatDisplay(String(prev.accumulator))} ${prev.pendingOp} ${formatDisplay(String(current))} =`,
      };
    });
  };

  const handleMemory = (kind: 'M+' | 'M-' | 'MR' | 'MC') => {
    setState((prev) => {
      const current = prev.display === 'Error' ? 0 : Number(prev.display);
      if (kind === 'MC') return { ...prev, memory: 0 };
      if (kind === 'MR') {
        return {
          ...prev,
          display: String(roundCalc(prev.memory)),
          resetOnNextDigit: true,
        };
      }
      if (kind === 'M+') {
        return {
          ...prev,
          memory: roundCalc(prev.memory + current),
          resetOnNextDigit: true,
        };
      }
      return {
        ...prev,
        memory: roundCalc(prev.memory - current),
        resetOnNextDigit: true,
      };
    });
  };

  const handlePaste = () => {
    if (!canPaste || state.display === 'Error') return;
    const val = Number(state.display);
    if (!Number.isFinite(val)) return;
    // Strip decimal for integer yen input while rounding cleanly
    const rounded = String(Math.round(Math.abs(val)));
    onPaste(rounded);
  };

  const btnBase =
    'min-h-[44px] rounded-xl font-mono text-base font-medium transition-colors active:scale-[0.97] flex items-center justify-center select-none';
  const btnNum = `${btnBase} bg-white text-slate-900 border border-slate-200 hover:bg-slate-50`;
  const btnMem = `${btnBase} min-h-[40px] text-xs font-sans font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200`;
  const btnOp = `${btnBase} bg-blue-50 text-blue-800 border border-blue-100 hover:bg-blue-100 text-lg`;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center lg:justify-end lg:right-6 lg:bottom-6 lg:inset-x-auto pointer-events-none"
      role="dialog"
      aria-label="電卓"
    >
      <div
        className={`sheet-slide-up pointer-events-auto w-full bg-[#F8FAFC] border-t border-slate-300 lg:border lg:rounded-2xl shadow-2xl shadow-slate-900/20 pb-safe transition-all ${
          state.expanded
            ? 'max-w-lg rounded-t-2xl'
            : 'max-w-md lg:w-[340px] rounded-t-2xl'
        }`}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">電卓</span>
            {state.memory !== 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-blue-700 font-medium">
                  M: {formatDisplay(String(state.memory))}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setState((p) => ({ ...p, expanded: !p.expanded }))}
              className="min-h-[36px] min-w-[36px] rounded-lg text-slate-600 hover:bg-slate-200/70 flex items-center justify-center"
              aria-label={state.expanded ? '電卓を縮小' : '電卓を拡大'}
              title={state.expanded ? '縮小' : '拡大'}
            >
              {state.expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] min-w-[36px] rounded-lg text-slate-600 hover:bg-slate-200/70 flex items-center justify-center"
              aria-label="電卓を閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Display */}
        <div className="px-4 pt-3 pb-2 bg-white border-b border-slate-200">
          <div className="h-4 text-right text-[11px] font-mono tabular-nums text-slate-400 truncate">
            {state.expression}
          </div>
          <div
            className={`text-right font-mono tabular-nums font-semibold tracking-tight text-slate-900 truncate ${
              state.expanded ? 'text-4xl py-1' : 'text-3xl'
            }`}
          >
            {formatDisplay(state.display)}
          </div>
        </div>

        <div className="p-3 space-y-2">
          {/* Memory row */}
          <div className="grid grid-cols-5 gap-1.5">
            <button type="button" onClick={() => handleMemory('MC')} className={btnMem}>
              MC
            </button>
            <button type="button" onClick={() => handleMemory('MR')} className={btnMem}>
              MR
            </button>
            <button type="button" onClick={() => handleMemory('M-')} className={btnMem}>
              M−
            </button>
            <button type="button" onClick={() => handleMemory('M+')} className={btnMem}>
              M+
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className={`${btnMem}`}
              aria-label="1文字削除"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          {/* Main keypad */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={handleAllClear}
              className={`${btnBase} bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-sans text-sm font-semibold`}
            >
              AC
            </button>
            <button
              type="button"
              onClick={handleClearEntry}
              className={`${btnBase} bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 font-sans text-sm font-semibold`}
            >
              C
            </button>
            <button
              type="button"
              onClick={handleToggleSign}
              className={`${btnBase} bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200`}
            >
              ±
            </button>
            <button type="button" onClick={() => handleOp('÷')} className={btnOp}>
              ÷
            </button>

            <button type="button" onClick={() => pushDigit('7')} className={btnNum}>
              7
            </button>
            <button type="button" onClick={() => pushDigit('8')} className={btnNum}>
              8
            </button>
            <button type="button" onClick={() => pushDigit('9')} className={btnNum}>
              9
            </button>
            <button type="button" onClick={() => handleOp('×')} className={btnOp}>
              ×
            </button>

            <button type="button" onClick={() => pushDigit('4')} className={btnNum}>
              4
            </button>
            <button type="button" onClick={() => pushDigit('5')} className={btnNum}>
              5
            </button>
            <button type="button" onClick={() => pushDigit('6')} className={btnNum}>
              6
            </button>
            <button type="button" onClick={() => handleOp('-')} className={btnOp}>
              −
            </button>

            <button type="button" onClick={() => pushDigit('1')} className={btnNum}>
              1
            </button>
            <button type="button" onClick={() => pushDigit('2')} className={btnNum}>
              2
            </button>
            <button type="button" onClick={() => pushDigit('3')} className={btnNum}>
              3
            </button>
            <button type="button" onClick={() => handleOp('+')} className={btnOp}>
              +
            </button>

            <button type="button" onClick={() => pushDigit('0')} className={btnNum}>
              0
            </button>
            <button type="button" onClick={() => pushDigit('00')} className={btnNum}>
              00
            </button>
            <button type="button" onClick={pushDecimal} className={btnNum}>
              .
            </button>
            <button
              type="button"
              onClick={handleEquals}
              className={`${btnBase} bg-[#1E3A8A] text-white hover:bg-blue-900 text-lg`}
            >
              =
            </button>
          </div>

          {/* Transfer button */}
          <button
            type="button"
            disabled={!canPaste || state.display === 'Error'}
            onClick={handlePaste}
            className="w-full min-h-[44px] rounded-xl font-sans text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:bg-slate-200 disabled:text-slate-500 bg-emerald-700 text-white hover:bg-emerald-800"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span className="truncate">
              {canPaste
                ? `選択欄${pasteLabel ? `（${pasteLabel}）` : ''}へ転記`
                : '金額欄をタップすると転記できます'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
