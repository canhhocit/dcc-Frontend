import * as React from 'react';
import { Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { apiClient } from '@/lib/api-client';
import type { SystemMetricsSnapshot } from '@/types/api';

interface LoadTimeSeriesPanelProps {
  history: SystemMetricsSnapshot[];
  serverLabel: string;
}

interface StatSummary {
  current: number;
  min: number;
  avg: number;
  max: number;
}

function summarize(values: number[]): StatSummary {
  if (values.length === 0) {
    return { current: 0, min: 0, avg: 0, max: 0 };
  }
  let min = values[0];
  let max = values[0];
  let sum = 0;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return {
    current: values[values.length - 1],
    min,
    avg: sum / values.length,
    max,
  };
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--:--';
  return date.toLocaleTimeString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

interface SingleGrafanaChartProps {
  title: string;
  unit?: string;
  values: number[];
  timestamps: string[];
  stats: StatSummary;
  strokeClass: string;
  fillClass: string;
  dotClass: string;
  decimals: number;
  minFloor?: number;
  hoverIdx: number | null;
  onHoverIdxChange: (idx: number | null) => void;
}

function SingleGrafanaChart({
  title,
  unit = '',
  values,
  timestamps,
  stats,
  strokeClass,
  fillClass,
  dotClass,
  decimals,
  minFloor = 1,
  hoverIdx,
  onHoverIdxChange,
}: SingleGrafanaChartProps) {
  const width = 520;
  const height = 132;
  const padL = 42;
  const padR = 12;
  const padT = 10;
  const padB = 20;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const yMax = Math.max(minFloor, stats.max * 1.2);
  const coords = values.map((v, idx) => {
    const x =
      values.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (values.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(v, yMax));
    const y = padT + innerH - (clamped / yMax) * innerH;
    return { x, y, v };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPoints =
    coords.length > 0
      ? `${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ${linePoints} ${coords[
          coords.length - 1
        ].x.toFixed(1)},${(padT + innerH).toFixed(1)}`
      : '';

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < coords.length ? hoverIdx : null;
  const activeCoord = activeIdx !== null ? coords[activeIdx] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (values.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / Math.max(1, innerW)));
    onHoverIdxChange(Math.round(ratio * (values.length - 1)));
  };

  const fmt = (n: number) => `${n.toFixed(decimals)}${unit}`;

  return (
    <div className="rounded-md border border-border bg-background/60 p-3">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${dotClass}`} />
          <span className="text-xs font-semibold text-foreground">{title}</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="font-semibold text-foreground">
            {activeCoord ? fmt(activeCoord.v) : fmt(stats.current)}
          </span>
          <span className="text-muted-foreground">min {fmt(stats.min)}</span>
          <span className="text-muted-foreground">avg {fmt(stats.avg)}</span>
          <span className="text-muted-foreground">max {fmt(stats.max)}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-32 w-full overflow-visible select-none"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => onHoverIdxChange(null)}
        role="img"
        aria-label={title}
      >
        {[0, 0.5, 1].map((step) => {
          const y = padT + innerH * (1 - step);
          const tickVal = yMax * step;
          const label =
            decimals === 0 ? String(Math.round(tickVal)) : tickVal.toFixed(decimals);
          return (
            <g key={step}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                className="stroke-border/60"
                strokeDasharray={step === 0 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-muted-foreground font-mono text-[10px]"
              >
                {label}
              </text>
            </g>
          );
        })}

        {areaPoints && <polygon points={areaPoints} className={fillClass} />}
        {linePoints && (
          <polyline
            fill="none"
            points={linePoints}
            className={strokeClass}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}

        {activeCoord && (
          <g>
            <line
              x1={activeCoord.x}
              y1={padT}
              x2={activeCoord.x}
              y2={padT + innerH}
              className="stroke-foreground/40"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle cx={activeCoord.x} cy={activeCoord.y} r="3.5" className={dotClass} />
          </g>
        )}

        {timestamps.length > 0 && (
          <>
            <text
              x={padL}
              y={height - 3}
              textAnchor="start"
              className="fill-muted-foreground font-mono text-[10px]"
            >
              {formatTime(timestamps[0])}
            </text>
            {timestamps.length > 2 && (
              <text
                x={padL + innerW / 2}
                y={height - 3}
                textAnchor="middle"
                className="fill-muted-foreground font-mono text-[10px]"
              >
                {formatTime(timestamps[Math.floor(timestamps.length / 2)])}
              </text>
            )}
            <text
              x={width - padR}
              y={height - 3}
              textAnchor="end"
              className="fill-muted-foreground font-mono text-[10px]"
            >
              {activeIdx !== null
                ? formatTime(timestamps[activeIdx])
                : formatTime(timestamps[timestamps.length - 1])}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export function LoadTimeSeriesPanel({ history, serverLabel }: LoadTimeSeriesPanelProps) {
  const { t, lang } = useLanguage();
  const [windowSize, setWindowSize] = React.useState<20 | 60 | 0>(60);
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const [topApis, setTopApis] = React.useState<Array<{ name: string; count: number }>>([]);
  const [topActions, setTopActions] = React.useState<Array<{ name: string; count: number }>>([]);

  React.useEffect(() => {
    let cancelled = false;
    const loadTop = async () => {
      try {
        const res = await apiClient.getPortalAnalyticsSummary(undefined, 15);
        if (!cancelled) {
          setTopApis(res.topApis ?? []);
          setTopActions(res.topEvents ?? []);
        }
      } catch {
        // Ignore if unauthenticated or offline in unit tests
      }
    };
    void loadTop();
    const id = window.setInterval(() => void loadTop(), 6000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const samples = React.useMemo(() => {
    if (windowSize === 0 || history.length <= windowSize) return history;
    return history.slice(-windowSize);
  }, [history, windowSize]);

  const timestamps = React.useMemo(() => samples.map((s) => s.timestamp), [samples]);
  const connValues = React.useMemo(
    () => samples.map((s) => s.activeConnections ?? 0),
    [samples],
  );
  const interactionValues = React.useMemo(
    () => samples.map((s) => s.interactionsLastMinute ?? 0),
    [samples],
  );
  const cpuValues = React.useMemo(
    () => samples.map((s) => s.cpuUsagePercent ?? 0),
    [samples],
  );

  const connStats = React.useMemo(() => summarize(connValues), [connValues]);
  const interactionStats = React.useMemo(() => summarize(interactionValues), [interactionValues]);
  const cpuStats = React.useMemo(() => summarize(cpuValues), [cpuValues]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>{t('overview.loadMonitorTitle')}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">
              {serverLabel}
            </span>
          </CardTitle>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {t('overview.loadMonitorSub')}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5 text-[11px]">
          {([
            [20, '20 pts'],
            [60, '60 pts'],
            [0, 'All'],
          ] as const).map(([val, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setWindowSize(val)}
              className={`rounded px-2 py-0.5 font-mono transition-colors ${
                windowSize === val
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <SingleGrafanaChart
          title={t('overview.activeConnections')}
          values={connValues}
          timestamps={timestamps}
          stats={connStats}
          strokeClass="stroke-emerald-500"
          fillClass="fill-emerald-500/15"
          dotClass="bg-emerald-500 fill-emerald-500"
          decimals={0}
          minFloor={4}
          hoverIdx={hoverIdx}
          onHoverIdxChange={setHoverIdx}
        />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <SingleGrafanaChart
            title={t('overview.interactions1m')}
            values={interactionValues}
            timestamps={timestamps}
            stats={interactionStats}
            strokeClass="stroke-amber-500"
            fillClass="fill-amber-500/15"
            dotClass="bg-amber-500 fill-amber-500"
            decimals={0}
            minFloor={4}
            hoverIdx={hoverIdx}
            onHoverIdxChange={setHoverIdx}
          />
          <SingleGrafanaChart
            title="CPU (%)"
            unit="%"
            values={cpuValues}
            timestamps={timestamps}
            stats={cpuStats}
            strokeClass="stroke-blue-500"
            fillClass="fill-blue-500/15"
            dotClass="bg-blue-500 fill-blue-500"
            decimals={1}
            minFloor={5}
            hoverIdx={hoverIdx}
            onHoverIdxChange={setHoverIdx}
          />
        </div>
        {(topApis.length > 0 || topActions.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5 text-[11px]">
            <span className="font-medium text-muted-foreground">
              {topApis.length > 0
                ? lang === 'vi'
                  ? 'API gọi nhiều (15p):'
                  : 'Top APIs (15m):'
                : lang === 'vi'
                  ? 'Tương tác gần đây (15p):'
                  : 'Top Actions (15m):'}
            </span>
            {(topApis.length > 0 ? topApis : topActions).slice(0, 6).map((item) => (
              <span
                key={item.name}
                className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-foreground"
              >
                <span>{item.name}</span>
                <strong className="text-amber-600 dark:text-amber-400">{item.count}</strong>
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
