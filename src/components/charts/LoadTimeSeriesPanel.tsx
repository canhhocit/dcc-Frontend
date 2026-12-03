import * as React from 'react';
import { Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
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

function buildPolyline(
  values: number[],
  width: number,
  height: number,
  padX: number,
  padY: number,
  maxVal: number,
): string {
  if (values.length === 0) return '';
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);
  const safeMax = maxVal > 0 ? maxVal : 1;
  return values
    .map((v, idx) => {
      const x =
        values.length === 1
          ? padX + innerW / 2
          : padX + (idx / (values.length - 1)) * innerW;
      const clamped = Math.max(0, Math.min(v, safeMax));
      const y = padY + innerH - (clamped / safeMax) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function LoadTimeSeriesPanel({ history, serverLabel }: LoadTimeSeriesPanelProps) {
  const { t } = useLanguage();
  const [windowSize, setWindowSize] = React.useState<20 | 60 | 0>(60);
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const samples = React.useMemo(() => {
    if (windowSize === 0 || history.length <= windowSize) return history;
    return history.slice(-windowSize);
  }, [history, windowSize]);

  const connValues = React.useMemo(
    () => samples.map((s) => s.activeConnections ?? 0),
    [samples],
  );
  const loadValues = React.useMemo(
    () => samples.map((s) => s.loadAverage1m ?? 0),
    [samples],
  );
  const cpuValues = React.useMemo(
    () => samples.map((s) => s.cpuUsagePercent ?? 0),
    [samples],
  );

  const connStats = React.useMemo(() => summarize(connValues), [connValues]);
  const loadStats = React.useMemo(() => summarize(loadValues), [loadValues]);
  const cpuStats = React.useMemo(() => summarize(cpuValues), [cpuValues]);

  const width = 760;
  const height = 210;
  const padX = 38;
  const padY = 16;

  const maxConn = Math.max(5, Math.ceil(connStats.max * 1.25));
  const maxLoad = Math.max(1, Math.ceil(loadStats.max * 1.25 * 10) / 10);

  const connPoints = buildPolyline(connValues, width, height, padX, padY, maxConn);
  const loadPoints = buildPolyline(loadValues, width, height, padX, padY, maxLoad);
  const cpuPoints = buildPolyline(cpuValues, width, height, padX, padY, 100);

  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const activeHoverIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < samples.length ? hoverIdx : null;
  const hoveredSample = activeHoverIdx !== null ? samples[activeHoverIdx] : null;
  const hoverX =
    activeHoverIdx !== null
      ? samples.length === 1
        ? padX + innerW / 2
        : padX + (activeHoverIdx / (samples.length - 1)) * innerW
      : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (samples.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padX) / Math.max(1, innerW)));
    const idx = Math.round(ratio * (samples.length - 1));
    setHoverIdx(idx);
  };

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
      <CardContent>
        <div className="relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-52 w-full overflow-visible select-none"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label="Grafana-style time series of active connections, load average, and CPU"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((step) => {
              const y = padY + innerH * (1 - step);
              const labelVal = Math.round(maxConn * step);
              return (
                <g key={step}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    className="stroke-border/60"
                    strokeDasharray={step === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padX - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-muted-foreground font-mono text-[10px]"
                  >
                    {labelVal}
                  </text>
                </g>
              );
            })}

            {cpuPoints && (
              <polyline
                fill="none"
                points={cpuPoints}
                className="stroke-blue-500/75"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                strokeLinejoin="round"
              />
            )}
            {loadPoints && (
              <polyline
                fill="none"
                points={loadPoints}
                className="stroke-amber-500"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
            )}
            {connPoints && (
              <polyline
                fill="none"
                points={connPoints}
                className="stroke-emerald-500"
                strokeWidth="2.25"
                strokeLinejoin="round"
              />
            )}

            {hoverX !== null && (
              <line
                x1={hoverX}
                y1={padY}
                x2={hoverX}
                y2={height - padY}
                className="stroke-foreground/40"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            )}

            {samples.length > 0 && (
              <>
                <text
                  x={padX}
                  y={height - 2}
                  textAnchor="start"
                  className="fill-muted-foreground font-mono text-[10px]"
                >
                  {formatTime(samples[0].timestamp)}
                </text>
                {samples.length > 2 && (
                  <text
                    x={padX + innerW / 2}
                    y={height - 2}
                    textAnchor="middle"
                    className="fill-muted-foreground font-mono text-[10px]"
                  >
                    {formatTime(samples[Math.floor(samples.length / 2)].timestamp)}
                  </text>
                )}
                <text
                  x={width - padX}
                  y={height - 2}
                  textAnchor="end"
                  className="fill-muted-foreground font-mono text-[10px]"
                >
                  {formatTime(samples[samples.length - 1].timestamp)}
                </text>
              </>
            )}
          </svg>

          {hoveredSample && (
            <div className="pointer-events-none absolute right-3 top-2 rounded-md border border-border bg-surface/95 px-2.5 py-1.5 font-mono text-[11px] shadow-sm">
              <div className="text-muted-foreground">{formatTime(hoveredSample.timestamp)}</div>
              <div className="mt-0.5 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <span>TCP:</span>
                <strong>{hoveredSample.activeConnections ?? 0}</strong>
              </div>
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <span>Load 1m:</span>
                <strong>{(hoveredSample.loadAverage1m ?? 0).toFixed(2)}</strong>
              </div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <span>CPU:</span>
                <strong>{hoveredSample.cpuUsagePercent.toFixed(1)}%</strong>
              </div>
            </div>
          )}
        </div>

        {/* Grafana-style Legend Table */}
        <div className="mt-3 overflow-x-auto border-t border-border pt-2.5">
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead>
              <tr className="text-muted-foreground">
                <th className="pb-1 font-medium">Metric</th>
                <th className="pb-1 text-right font-medium">Current</th>
                <th className="pb-1 text-right font-medium">Min</th>
                <th className="pb-1 text-right font-medium">Avg</th>
                <th className="pb-1 text-right font-medium">Max</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              <tr>
                <td className="py-1 font-sans text-xs text-foreground">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
                  {t('overview.activeConnections')}
                </td>
                <td className="py-1 text-right font-semibold text-foreground">{connStats.current}</td>
                <td className="py-1 text-right text-muted-foreground">{connStats.min}</td>
                <td className="py-1 text-right text-muted-foreground">{connStats.avg.toFixed(1)}</td>
                <td className="py-1 text-right text-muted-foreground">{connStats.max}</td>
              </tr>
              <tr>
                <td className="py-1 font-sans text-xs text-foreground">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-500" />
                  {t('overview.loadAvg1m')}
                </td>
                <td className="py-1 text-right font-semibold text-foreground">{loadStats.current.toFixed(2)}</td>
                <td className="py-1 text-right text-muted-foreground">{loadStats.min.toFixed(2)}</td>
                <td className="py-1 text-right text-muted-foreground">{loadStats.avg.toFixed(2)}</td>
                <td className="py-1 text-right text-muted-foreground">{loadStats.max.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-1 font-sans text-xs text-foreground">
                  <span className="mr-2 inline-block h-2 w-2 rounded-full bg-blue-500" />
                  CPU (%)
                </td>
                <td className="py-1 text-right font-semibold text-foreground">{cpuStats.current.toFixed(1)}%</td>
                <td className="py-1 text-right text-muted-foreground">{cpuStats.min.toFixed(1)}%</td>
                <td className="py-1 text-right text-muted-foreground">{cpuStats.avg.toFixed(1)}%</td>
                <td className="py-1 text-right text-muted-foreground">{cpuStats.max.toFixed(1)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
