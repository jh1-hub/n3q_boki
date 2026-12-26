import React from 'react';

export interface DonutSegment {
  value: number;
  color: string;
  label?: string;
}

interface Props {
  segments: DonutSegment[];
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  centerValue: string;
  centerSub?: string;
  valueClassName?: string;
  subClassName?: string;
  ariaLabel: string;
}

/**
 * Crisp inline SVG donut chart with smooth rounded caps (single-segment)
 * or stacked proportional arcs (multi-segment).
 */
export const DonutChart: React.FC<Props> = ({
  segments,
  size = 86,
  strokeWidth = 9,
  trackColor = 'rgba(255,255,255,0.12)',
  centerValue,
  centerSub,
  valueClassName = 'text-lg font-extrabold text-white',
  subClassName = 'text-[9px] text-slate-300',
  ariaLabel,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const nonZero = segments.filter((s) => s.value > 0);
  const isSingle = nonZero.length === 1;

  let offsetAcc = 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          nonZero.map((seg, idx) => {
            const frac = Math.max(0, seg.value) / total;
            const segLen = Math.max(0, frac * circumference);
            const dashOffset = -offsetAcc;
            offsetAcc += segLen;
            return (
              <circle
                key={`${seg.label ?? 'seg'}-${idx}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeLinecap={isSingle ? 'round' : 'butt'}
                strokeDasharray={`${segLen} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none leading-none">
        <span className={`font-mono tabular-nums tracking-tight ${valueClassName}`}>
          {centerValue}
        </span>
        {centerSub && (
          <span className={`mt-1 leading-none ${subClassName}`}>{centerSub}</span>
        )}
      </div>
    </div>
  );
};
