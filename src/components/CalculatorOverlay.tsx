import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Check,
  Delete,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { CalcSizeMode, CalcState } from '../types';
import { playCalcPasteSound } from '../utils/sound';

interface Props {
  open: boolean;
  onClose: () => void;
  state: CalcState;
  setState: React.Dispatch<React.SetStateAction<CalcState>>;
  canPaste: boolean;
  pasteLabel?: string;
  onPaste: (value: string) => void;
  hasFooterNav?: boolean;
  soundEnabled?: boolean;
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

const SIZE_ORDER: CalcSizeMode[] = ['mini', 'normal', 'large'];
const SIZE_LABELS: Record<CalcSizeMode, string> = {
  mini: '小',
  normal: '中',
  large: '大',
};

export const INITIAL_CALC_STATE: CalcState = {
  display: '0',
  accumulator: null,
  pendingOp: null,
  resetOnNextDigit: false,
  memory: 0,
  expression: '',
  sizeMode: 'normal',
  dockSide: 'right',
};

export const CalculatorOverlay: React.FC<Props> = ({
  open,
  onClose,
  state,
  setState,
  canPaste,
  pasteLabel,
  onPaste,
  hasFooterNav = true,
  soundEnabled = true,
}) => {
  const [pastedFeedback, setPastedFeedback] = useState(false);
  const pasteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pasteTimerRef.current !== null) window.clearTimeout(pasteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open && pastedFeedback) {
      setPastedFeedback(false);
    }
  }, [open, pastedFeedback]);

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
      sizeMode: prev.sizeMode,
      dockSide: prev.dockSide,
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

  const handlePercent = () => {
    setState((prev) => {
      if (prev.display === 'Error') return prev;
      const current = Number(prev.display);
      if (!Number.isFinite(current)) return prev;

      if (prev.accumulator !== null && prev.pendingOp) {
        const a = prev.accumulator;
        let res: number | null = null;
        if (prev.pendingOp === '+') {
          res = roundCalc(a + (a * current) / 100);
        } else if (prev.pendingOp === '-') {
          res = roundCalc(a - (a * current) / 100);
        } else if (prev.pendingOp === '×') {
          res = roundCalc(a * (current / 100));
        } else if (prev.pendingOp === '÷') {
          if (current === 0) res = null;
          else res = roundCalc(a / (current / 100));
        }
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
          expression: `${formatDisplay(String(a))} ${prev.pendingOp} ${formatDisplay(String(current))}% =`,
        };
      }

      const res = roundCalc(current / 100);
      return {
        ...prev,
        display: String(res),
        resetOnNextDigit: true,
        expression: `${formatDisplay(String(current))}% =`,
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
    playCalcPasteSound(soundEnabled);
    setPastedFeedback(true);
    if (pasteTimerRef.current !== null) window.clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = window.setTimeout(() => {
      setPastedFeedback(false);
    }, 1200);
  };

  const isMini = state.sizeMode === 'mini';
  const isLarge = state.sizeMode === 'large';

  const shrinkSize = () => {
    const idx = SIZE_ORDER.indexOf(state.sizeMode);
    if (idx > 0) {
      setState((p) => ({ ...p, sizeMode: SIZE_ORDER[idx - 1] }));
    }
  };

  const growSize = () => {
    const idx = SIZE_ORDER.indexOf(state.sizeMode);
    if (idx < SIZE_ORDER.length - 1) {
      setState((p) => ({ ...p, sizeMode: SIZE_ORDER[idx + 1] }));
    }
  };

  const btnBase = isMini
    ? 'h-[28px] rounded-md font-mono text-xs font-medium transition-colors active:scale-[0.96] flex items-center justify-center select-none'
    : isLarge
    ? 'min-h-[46px] rounded-xl font-mono text-lg font-medium transition-colors active:scale-[0.97] flex items-center justify-center select-none'
    : 'min-h-[38px] rounded-lg font-mono text-sm font-medium transition-colors active:scale-[0.97] flex items-center justify-center select-none';

  const btnNum = `${btnBase} bg-white text-slate-900 border border-slate-200 hover:bg-slate-50`;
  const btnMem = isMini
    ? 'h-[22px] rounded text-[10px] font-sans font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center select-none active:scale-[0.96]'
    : `${btnBase} ${isLarge ? 'min-h-[38px] text-xs' : 'min-h-[32px] text-[11px]'} font-sans font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200`;
  const btnOp = `${btnBase} bg-blue-50 text-blue-800 border border-blue-100 hover:bg-blue-100 ${
    isMini ? 'text-xs font-semibold' : isLarge ? 'text-xl' : 'text-base'
  }`;

  const positionClass = isLarge
    ? `fixed inset-x-0 ${hasFooterNav ? 'bottom-[54px]' : 'bottom-0'} lg:bottom-6 lg:right-6 lg:left-auto z-50 flex justify-center lg:justify-end pointer-events-none`
    : `fixed ${hasFooterNav ? 'bottom-[56px]' : 'bottom-2'} ${
        state.dockSide === 'left' ? 'left-2 sm:left-4' : 'right-2 sm:right-4'
      } z-50 pointer-events-none`;

  const cardWidthClass = isMini
    ? 'w-[192px] sm:w-[212px] rounded-xl'
    : isLarge
    ? 'w-full max-w-md lg:w-[400px] rounded-t-2xl lg:rounded-2xl'
    : 'w-[280px] sm:w-[310px] max-w-[calc(100vw-16px)] rounded-2xl';

  return (
    <div className={positionClass} role="dialog" aria-label="電卓">
      <div
        className={`sheet-slide-up pointer-events-auto bg-[#F8FAFC]/95 backdrop-blur-sm border border-slate-300 shadow-2xl shadow-slate-900/20 overflow-hidden transition-all ${cardWidthClass}`}
      >
        {/* Top bar */}
        <div
          className={`flex items-center justify-between border-b border-slate-200 bg-slate-100/80 ${
            isMini ? 'px-1.5 py-1' : 'px-3 py-1.5'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 text-slate-600">
            <span className={`font-semibold text-slate-900 shrink-0 ${isMini ? 'text-[10px]' : 'text-xs'}`}>
              電卓
            </span>
            <span
              className={`font-mono text-slate-500 shrink-0 ${isMini ? 'text-[9px]' : 'text-[10px]'}`}
              title="現在のサイズ"
            >
              {SIZE_LABELS[state.sizeMode]}
            </span>
            {state.memory !== 0 && (
              <span
                className={`font-mono tabular-nums text-blue-700 font-medium truncate ${
                  isMini ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                M:{formatDisplay(String(state.memory))}
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {!isLarge && (
              <button
                type="button"
                onClick={() =>
                  setState((p) => ({
                    ...p,
                    dockSide: p.dockSide === 'right' ? 'left' : 'right',
                  }))
                }
                className={`rounded text-slate-600 hover:bg-slate-200/80 flex items-center justify-center ${
                  isMini ? 'h-6 w-6' : 'h-7 w-7'
                }`}
                aria-label={state.dockSide === 'right' ? '電卓を左へ移動' : '電卓を右へ移動'}
                title={state.dockSide === 'right' ? '左へ寄せる' : '右へ寄せる'}
              >
                <ArrowLeftRight className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
              </button>
            )}
            <button
              type="button"
              disabled={isMini}
              onClick={shrinkSize}
              className={`rounded text-slate-600 hover:bg-slate-200/80 disabled:opacity-30 flex items-center justify-center ${
                isMini ? 'h-6 w-6' : 'h-7 w-7'
              }`}
              aria-label="電卓を小さくする"
              title="縮小（小/中/大）"
            >
              <Minimize2 className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
            <button
              type="button"
              disabled={isLarge}
              onClick={growSize}
              className={`rounded text-slate-600 hover:bg-slate-200/80 disabled:opacity-30 flex items-center justify-center ${
                isMini ? 'h-6 w-6' : 'h-7 w-7'
              }`}
              aria-label="電卓を大きくする"
              title="拡大（小/中/大）"
            >
              <Maximize2 className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`rounded text-slate-600 hover:bg-slate-200/80 flex items-center justify-center ${
                isMini ? 'h-6 w-6' : 'h-7 w-7'
              }`}
              aria-label="電卓を閉じる"
            >
              <X className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
          </div>
        </div>

        {/* Display */}
        <div
          className={`bg-white border-b border-slate-200 ${
            isMini ? 'px-2 py-1' : 'px-3 pt-2 pb-1.5'
          }`}
        >
          {!isMini && (
            <div className="h-3.5 text-right text-[10px] font-mono tabular-nums text-slate-400 truncate">
              {state.expression}
            </div>
          )}
          <div
            className={`text-right font-mono tabular-nums font-semibold tracking-tight text-slate-900 truncate ${
              isMini ? 'text-lg leading-tight' : isLarge ? 'text-4xl py-1' : 'text-2xl leading-tight'
            }`}
          >
            {formatDisplay(state.display)}
          </div>
        </div>

        <div className={isMini ? 'p-1.5 space-y-1' : 'p-2.5 space-y-1.5'}>
          {/* Memory & utility row */}
          <div className={`grid grid-cols-6 ${isMini ? 'gap-0.5' : 'gap-1'}`}>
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
              onClick={handleToggleSign}
              className={btnMem}
              aria-label="符号を反転"
              title="符号反転"
            >
              ±
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className={btnMem}
              aria-label="1文字削除"
            >
              <Delete className={isMini ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
          </div>

          {/* Main keypad */}
          <div className={`grid grid-cols-4 ${isMini ? 'gap-1' : 'gap-1.5'}`}>
            <button
              type="button"
              onClick={handleAllClear}
              className={`${btnBase} bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 font-sans font-semibold ${
                isMini ? 'text-[10px]' : 'text-xs'
              }`}
            >
              AC
            </button>
            <button
              type="button"
              onClick={handleClearEntry}
              className={`${btnBase} bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 font-sans font-semibold ${
                isMini ? 'text-[10px]' : 'text-xs'
              }`}
            >
              C
            </button>
            <button
              type="button"
              onClick={handlePercent}
              className={`${btnOp} font-semibold`}
              aria-label="パーセント計算"
              title="パーセント（例: 100000×2%、110000÷110%）"
            >
              %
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
              className={`${btnBase} bg-[#1E3A8A] text-white hover:bg-blue-900 ${
                isMini ? 'text-xs' : isLarge ? 'text-xl' : 'text-base'
              }`}
            >
              =
            </button>
          </div>

          {/* Transfer button */}
          <button
            type="button"
            disabled={!canPaste || state.display === 'Error'}
            onClick={handlePaste}
            className={`w-full rounded-lg font-sans font-semibold flex items-center justify-center gap-1 transition-all disabled:bg-slate-200 disabled:text-slate-500 text-white ${
              pastedFeedback
                ? 'bg-emerald-500 ring-2 ring-emerald-300'
                : 'bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98]'
            } ${
              isMini ? 'h-[26px] text-[10px] px-1' : isLarge ? 'min-h-[44px] text-sm px-2' : 'min-h-[36px] text-xs px-2'
            }`}
          >
            {pastedFeedback ? (
              <Check className={isMini ? 'w-3 h-3 shrink-0' : 'w-4 h-4 shrink-0'} />
            ) : (
              <ArrowDownLeft className={isMini ? 'w-3 h-3 shrink-0' : 'w-4 h-4 shrink-0'} />
            )}
            <span className="truncate">
              {pastedFeedback
                ? '転記しました'
                : canPaste
                ? isMini
                  ? '選択欄へ転記'
                  : `選択欄${pasteLabel ? `（${pasteLabel}）` : ''}へ転記`
                : isMini
                ? '金額欄で転記可'
                : '金額欄をタップすると転記できます'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
