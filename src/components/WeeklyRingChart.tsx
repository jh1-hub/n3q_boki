import React from 'react';
import type { WeeklyDayBar } from '../utils/studyEngine';

interface Props {
  days: WeeklyDayBar[];
  size?: number;
  strokeWidth?: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * 7-segment Mon–Sun circular progress ring (Study Sapuri style):
 * Each studied day lights up its slice clockwise from 12 o'clock.
 */
export const WeeklyRingChart: React.FC<Props> = ({
  days,
  size = 92,
  strokeWidth = 10,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = (size - strokeWidth - 6) / 2;
  const segSpan = 360 / 7;
  const gapDeg = 9;
  const activeCount = days.filter((d) => d.count > 0 || d.hasExam).length;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`今週の学習達成 ${activeCount}/7日（${days
        .map((d) => `${d.label}${d.count > 0 || d.hasExam ? '済' : '未'}`)
        .join('・')}）`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {days.map((day, i) => {
          const start = i * segSpan + gapDeg / 2;
          const end = (i + 1) * segSpan - gapDeg / 2;
          const isLit = day.count > 0 || day.hasExam;
          const isStrong = day.count >= 5 || day.hasExam;
          const strokeColor = isStrong
            ? '#0F766E'
            : isLit
            ? '#14B8A6'
            : '#E2E8F0';
          const arcD = describeArc(cx, cy, radius, start, end);

          return (
            <g key={day.dateKey}>
              {day.isToday && (
                <path
                  d={describeArc(cx, cy, radius + strokeWidth / 2 + 2.5, start, end)}
                  fill="none"
                  stroke={isLit ? '#0F766E' : '#64748B'}
                  strokeWidth={2}
                  strokeLinecap="round"
                  opacity={isLit ? 0.6 : 0.4}
                />
              )}
              <path
                d={arcD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className="transition-colors duration-300"
              />
            </g>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none leading-none">
        <div className="font-mono tabular-nums tracking-tight text-slate-900">
          <span className="text-xl font-extrabold">{activeCount}</span>
          <span className="text-[11px] font-bold text-slate-400">/7</span>
        </div>
        <span className="text-[9.5px] font-semibold text-teal-700 mt-1 leading-none">
          日達成
        </span>
      </div>
    </div>
  );
};
