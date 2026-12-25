import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Maximize2,
  Minimize2,
  PenTool,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  tool: 'pen' | 'eraser';
  points: StrokePoint[];
}

interface Props {
  /** Use compact styling inside mock exam screen */
  examMode?: boolean;
}

/**
 * Ephemeral scratchpad memo for journal questions.
 * Supports switching between plain text and freehand canvas drawing.
 * Intentionally stores NOTHING in localStorage/IndexedDB so unmounting discards it cleanly.
 */
export const JournalMemoPad: React.FC<Props> = ({ examMode = false }) => {
  const [mode, setMode] = useState<'text' | 'draw'>('text');
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [expanded, setExpanded] = useState(false);
  const [memoText, setMemoText] = useState('');
  const [strokeCount, setStrokeCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const logicalSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = logicalSizeRef.current;
    ctx.clearRect(0, 0, w, h);

    // Light T-account scratchpad dotted grid
    ctx.save();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    const step = 18;
    for (let gx = step; gx < w; gx += step) {
      for (let gy = step; gy < h; gy += step) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }
    ctx.restore();

    const drawStroke = (st: Stroke) => {
      if (st.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (st.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 18;
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#0f172a';
      }
      ctx.beginPath();
      const p0 = st.points[0];
      if (st.points.length === 1) {
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p0.x + 0.1, p0.y + 0.1);
      } else {
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < st.points.length; i++) {
          ctx.lineTo(st.points[i].x, st.points[i].y);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of strokesRef.current) drawStroke(s);
    if (activeStrokeRef.current) drawStroke(activeStrokeRef.current);
  }, []);

  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const rect = wrapper.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevW = logicalSizeRef.current.w;
    const prevH = logicalSizeRef.current.h;

    if (Math.abs(rect.width - prevW) < 1 && Math.abs(rect.height - prevH) < 1) {
      redrawAll();
      return;
    }

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    logicalSizeRef.current = { w: rect.width, h: rect.height };
    redrawAll();
  }, [redrawAll]);

  useEffect(() => {
    if (mode !== 'draw') return;
    syncCanvasSize();
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncCanvasSize());
    ro.observe(wrapper);
    return () => ro.disconnect();
  }, [mode, expanded, syncCanvasSize]);

  const getPointerPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = {
      tool,
      points: [getPointerPoint(e)],
    };
    redrawAll();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getPointerPoint(e));
    redrawAll();
  };

  const finishStroke = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current.push(activeStrokeRef.current);
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redrawAll();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    redrawAll();
  };

  const handleClear = () => {
    if (mode === 'text') {
      setMemoText('');
    } else {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      setStrokeCount(0);
      redrawAll();
    }
  };

  const hasContent = mode === 'text' ? memoText.length > 0 : strokeCount > 0;

  return (
    <section
      className={`border border-slate-200 bg-slate-50/75 overflow-hidden ${
        examMode ? 'rounded' : 'rounded-xl'
      }`}
      aria-label="計算メモ欄"
    >
      {/* Compact toolbar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-200/80 bg-white/75">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-semibold text-slate-600 shrink-0">メモ</span>
          <div
            className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px]"
            role="tablist"
            aria-label="メモ入力方式"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'text'}
              onClick={() => setMode('text')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                mode === 'text'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Type className="w-3 h-3" />
              <span>テキスト</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'draw'}
              onClick={() => setMode('draw')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                mode === 'draw'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <PenTool className="w-3 h-3" />
              <span>手書き</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {mode === 'draw' && (
            <>
              <button
                type="button"
                onClick={() => setTool((t) => (t === 'pen' ? 'eraser' : 'pen'))}
                aria-label={tool === 'pen' ? '消しゴムに切替' : 'ペンに切替'}
                title={tool === 'pen' ? 'ペン使用中（タップで消しゴム）' : '消しゴム使用中（タップでペン）'}
                className={`h-7 px-2 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                  tool === 'eraser'
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tool === 'eraser' ? <Eraser className="w-3 h-3" /> : <PenTool className="w-3 h-3" />}
                <span className="hidden sm:inline">{tool === 'eraser' ? '消ゴム' : 'ペン'}</span>
              </button>
              <button
                type="button"
                disabled={strokeCount === 0}
                onClick={handleUndo}
                aria-label="1つ戻す"
                title="1つ戻す"
                className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 inline-flex items-center justify-center"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'メモ欄を小さくする' : 'メモ欄を広げる'}
            title={expanded ? '元に戻す' : '広げる'}
            className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            disabled={!hasContent}
            onClick={handleClear}
            aria-label="メモを消去"
            title="消去"
            className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-35 inline-flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Input body */}
      {mode === 'text' ? (
        <textarea
          value={memoText}
          onChange={(e) => setMemoText(e.target.value)}
          placeholder="計算式・T勘定・月割メモなど（回答後に自動消去）"
          aria-label="仕訳用テキストメモ"
          className={`w-full resize-none bg-transparent px-3 py-2 text-xs sm:text-sm font-mono leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none ${
            expanded ? 'h-[240px] sm:h-[280px]' : 'h-[116px] sm:h-[136px]'
          }`}
        />
      ) : (
        <div
          ref={wrapperRef}
          className={`relative w-full bg-white overflow-hidden transition-[height] ${
            expanded ? 'h-[240px] sm:h-[280px]' : 'h-[148px] sm:h-[172px]'
          }`}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className={`w-full h-full block touch-none ${
              tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'
            }`}
            aria-label="仕訳用手書きメモ領域"
          />
          {strokeCount === 0 && (
            <p className="pointer-events-none select-none absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
              指やマウスで自由にメモできます（回答後に自動消去）
            </p>
          )}
        </div>
      )}
    </section>
  );
};
