import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SparklineSeries {
  label: string;
  values: number[];
  strokeClass: string;
  fillClass?: string;
}

interface SparklineChartProps {
  series: SparklineSeries[];
  min?: number;
  max?: number;
  height?: number;
  className?: string;
  ariaLabel?: string;
}

export const SparklineChart = React.memo(function SparklineChart({
  series,
  min = 0,
  max,
  height = 56,
  className,
  ariaLabel = 'Metrics trend chart',
}: SparklineChartProps) {
  const width = 240;
  const padY = 4;
  const usableHeight = height - padY * 2;

  const allValues = series.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
  const computedMax =
    max !== undefined
      ? max
      : Math.max(allValues.length > 0 ? Math.max(...allValues) : 1, min + 1);
  const range = Math.max(computedMax - min, 0.0001);

  const buildPath = (values: number[]) => {
    if (values.length === 0) return { line: '', area: '' };
    const safeValues = values.length === 1 ? [values[0], values[0]] : values;
    const stepX = width / (safeValues.length - 1);

    const coords = safeValues.map((val, idx) => {
      const clamped = Math.max(min, Math.min(computedMax, Number.isFinite(val) ? val : min));
      const x = idx * stepX;
      const y = padY + usableHeight - ((clamped - min) / range) * usableHeight;
      return { x, y };
    });

    const line = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${width.toFixed(1)} ${(height - padY).toFixed(1)} L 0 ${(
      height - padY
    ).toFixed(1)} Z`;

    return { line, area };
  };

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn('w-full overflow-visible', className)}
      style={{ height }}
    >
      {/* Subtle horizontal reference lines */}
      <line
        x1={0}
        y1={padY}
        x2={width}
        y2={padY}
        className="stroke-border/60"
        strokeWidth={0.75}
        strokeDasharray="2 3"
      />
      <line
        x1={0}
        y1={height / 2}
        x2={width}
        y2={height / 2}
        className="stroke-border/50"
        strokeWidth={0.75}
        strokeDasharray="2 3"
      />
      <line
        x1={0}
        y1={height - padY}
        x2={width}
        y2={height - padY}
        className="stroke-border/70"
        strokeWidth={0.75}
      />

      {series.map((s) => {
        const { line, area } = buildPath(s.values);
        if (!line) return null;
        return (
          <g key={s.label}>
            {s.fillClass && <path d={area} className={s.fillClass} />}
            <path
              d={line}
              fill="none"
              className={s.strokeClass}
              strokeWidth={1.6}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
    </svg>
  );
});
