import * as React from 'react';
import { Activity, Cpu, HardDrive, MemoryStick, Pause, Play, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { useMetricsStream } from '@/hooks/useMetricsStream';
import { apiClient } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';
import type { SystemMetricsSnapshot } from '@/types/api';

type ValueFormatter = (value: number) => string;

const SAMPLE_OPTIONS = [60, 120, 300] as const;
const LIVE_BUFFER_SIZE = 300;

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatRate(value: number): string {
  return `${formatBytes(Math.max(0, value))}/s`;
}

function formatTime(value: string, language: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function MetricLineChart({
  title,
  points,
  series,
  fixedMax,
  formatValue,
  language,
}: {
  title: string;
  points: SystemMetricsSnapshot[];
  series: { label: string; color: string; value: (point: SystemMetricsSnapshot) => number }[];
  fixedMax?: number;
  formatValue: ValueFormatter;
  language: string;
}) {
  const chartWidth = 800;
  const chartHeight = 250;
  const left = 64;
  const right = 18;
  const top = 14;
  const bottom = 38;
  const plotWidth = chartWidth - left - right;
  const plotHeight = chartHeight - top - bottom;
  const values = points.flatMap((point) => series.map((item) => item.value(point)));
  const maximum = fixedMax ?? Math.max(1, ...values.filter(Number.isFinite)) * 1.1;
  const safeMaximum = Math.max(0.001, maximum);

  const pointPosition = (value: number, index: number) => ({
    x: left + (points.length <= 1 ? plotWidth : (index / (points.length - 1)) * plotWidth),
    y: top + plotHeight - (Math.min(safeMaximum, Math.max(0, value)) / safeMaximum) * plotHeight,
  });

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const firstTime = points[0]?.timestamp;
  const lastTime = points[points.length - 1]?.timestamp;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <span className="text-[10px] text-muted-foreground">
          {points.length > 0 ? `${points.length} ${language === 'vi' ? 'mẫu' : 'samples'}` : ''}
        </span>
      </CardHeader>
      <CardContent className="pt-3">
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
          {series.map((item) => {
            const latest = points[points.length - 1];
            const currentValue = latest ? item.value(latest) : null;
            const peak = values.length > 0
              ? Math.max(...points.map((point) => item.value(point)))
              : null;
            return (
              <div key={item.label} className="flex items-center gap-2 text-[11px]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <span className="text-muted-foreground">{item.label}</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {currentValue === null ? '—' : formatValue(currentValue)}
                </span>
                {peak !== null && (
                  <span className="text-muted-foreground">
                    {language === 'vi' ? 'Cao nhất' : 'Peak'} {formatValue(peak)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {points.length === 0 ? (
          <div className="flex h-[210px] items-center justify-center text-xs text-muted-foreground">
            {language === 'vi' ? 'Chưa có dữ liệu đo.' : 'No metric samples yet.'}
          </div>
        ) : (
          <>
            <svg
              role="img"
              aria-label={title}
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              preserveAspectRatio="none"
              className="h-[210px] w-full overflow-visible"
            >
              {yTicks.map((fraction) => {
                const y = top + plotHeight * (1 - fraction);
                return (
                  <g key={fraction}>
                    <line
                      x1={left}
                      y1={y}
                      x2={chartWidth - right}
                      y2={y}
                      className="stroke-border"
                      strokeDasharray={fraction === 0 ? undefined : '3 5'}
                      strokeWidth={1}
                    />
                    <text
                      x={left - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-muted-foreground"
                      fontSize="11"
                    >
                      {formatValue(safeMaximum * fraction)}
                    </text>
                  </g>
                );
              })}
              {series.map((item) => {
                const positions = points.map((point, index) => pointPosition(item.value(point), index));
                const linePath = positions
                  .map((position, index) => `${index === 0 ? 'M' : 'L'} ${position.x.toFixed(2)} ${position.y.toFixed(2)}`)
                  .join(' ');
                return (
                  <g key={item.label}>
                    <path
                      d={linePath}
                      fill="none"
                      stroke={item.color}
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    {positions.map((position, index) => (
                      <circle
                        key={`${item.label}-${points[index].timestamp}`}
                        cx={position.x}
                        cy={position.y}
                        r={points.length > 100 ? 1.8 : 2.8}
                        fill={item.color}
                      >
                        <title>
                          {`${formatTime(points[index].timestamp, language)} · ${item.label}: ${formatValue(item.value(points[index]))}`}
                        </title>
                      </circle>
                    ))}
                  </g>
                );
              })}
              <text x={left} y={chartHeight - 8} className="fill-muted-foreground" fontSize="11">
                {firstTime ? formatTime(firstTime, language) : ''}
              </text>
              <text
                x={chartWidth - right}
                y={chartHeight - 8}
                textAnchor="end"
                className="fill-muted-foreground"
                fontSize="11"
              >
                {lastTime ? formatTime(lastTime, language) : ''}
              </text>
            </svg>
            <p className="sr-only">
              {points.length} {language === 'vi' ? 'mẫu dữ liệu theo thời gian' : 'time-series samples'}.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function MonitoringPage() {
  const { activeEnv, activeEnvId } = useEnvironment();
  const { refreshTick } = useAppStatus();
  const { lang, t } = useLanguage();
  const { pushToast } = useToast();
  const [sampleCount, setSampleCount] = React.useState<number>(60);
  const [streamReady, setStreamReady] = React.useState(false);
  const [liveEnabled, setLiveEnabled] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const { history, latest, connectionState, seedHistory } = useMetricsStream({
    enabled: streamReady && liveEnabled && Boolean(activeEnvId),
    maxPoints: LIVE_BUFFER_SIZE,
    envId: activeEnvId,
  });
  const visibleHistory = history.slice(-sampleCount);

  React.useEffect(() => {
    let cancelled = false;
    setStreamReady(false);
    setLoading(true);
    setError(null);
    seedHistory([]);
    if (!activeEnvId) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    apiClient.getSystemHistory(sampleCount, activeEnvId)
      .then((points) => {
        if (cancelled) return;
        seedHistory(points);
        setStreamReady(true);
      })
      .catch((cause) => {
        if (cancelled) return;
        const message = cause instanceof Error ? cause.message : 'Unable to load metric history';
        setError(message);
        pushToast({
          title: t('monitoring.loadFailed'),
          description: message,
          variant: 'error',
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeEnvId, pushToast, refreshTick, sampleCount, seedHistory, t]);

  const retry = () => {
    if (!activeEnvId) return;
    setError(null);
    setLoading(true);
    apiClient.getSystemHistory(sampleCount, activeEnvId)
      .then((points) => {
        seedHistory(points);
        setStreamReady(true);
      })
      .catch((cause) => {
        const message = cause instanceof Error ? cause.message : t('monitoring.loadFailed');
        setError(message);
        pushToast({ title: t('monitoring.loadFailed'), description: message, variant: 'error' });
      })
      .finally(() => setLoading(false));
  };

  const statCards = [
    {
      key: 'cpuUsagePercent' as const,
      label: t('overview.cpu'),
      icon: Cpu,
      value: latest ? formatPercent(latest.cpuUsagePercent) : '—',
      detail: t('monitoring.currentValue'),
    },
    {
      key: 'memoryUsagePercent' as const,
      label: t('overview.memory'),
      icon: MemoryStick,
      value: latest ? formatPercent(latest.memoryUsagePercent) : '—',
      detail: latest ? `${formatBytes(latest.memoryUsedBytes)} / ${formatBytes(latest.memoryTotalBytes)}` : t('monitoring.waiting'),
    },
    {
      key: 'diskUsagePercent' as const,
      label: t('overview.disk'),
      icon: HardDrive,
      value: latest ? formatPercent(latest.diskUsagePercent) : '—',
      detail: latest ? `${formatBytes(latest.diskUsedBytes)} / ${formatBytes(latest.diskTotalBytes)}` : t('monitoring.waiting'),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{t('monitoring.subtitle')}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t('monitoring.server')}: <span className="font-medium text-foreground">{activeEnv.name}</span>
            {activeEnv.host ? <span className="ml-1 font-mono">({activeEnv.host})</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-surface p-1" role="group" aria-label={t('monitoring.timeRange')}>
            {SAMPLE_OPTIONS.map((count) => (
              <Button
                key={count}
                size="sm"
                variant={sampleCount === count ? 'secondary' : 'ghost'}
                aria-pressed={sampleCount === count}
                aria-label={`${count} ${t('monitoring.samples')}`}
                onClick={() => setSampleCount(count)}
              >
                {count}
              </Button>
            ))}
          </div>
          <Button
            variant={liveEnabled ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={liveEnabled}
            onClick={() => setLiveEnabled((enabled) => !enabled)}
          >
            {liveEnabled ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            {liveEnabled ? t('monitoring.pauseLive') : t('monitoring.resumeLive')}
          </Button>
          <Button variant="outline" size="sm" onClick={retry} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('common.refresh')}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ key, label, icon: Icon, value, detail }) => (
          <Card key={key}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium">{label}</span>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">{value}</p>
              <p className="mt-1 truncate text-[11px] text-muted-foreground">{detail}</p>
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium">{t('overview.network')}</span>
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="mt-2 space-y-1 font-mono text-sm font-semibold tabular-nums">
              <p className="text-blue-500">↓ {latest ? formatRate(latest.networkRxBytesPerSec) : '—'}</p>
              <p className="text-emerald-500">↑ {latest ? formatRate(latest.networkTxBytesPerSec) : '—'}</p>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{t('monitoring.currentValue')}</p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p role="alert" className="text-xs text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={retry}>{t('common.refresh')}</Button>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{t('monitoring.resourceUsage')}</h2>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground" role="status">
          <span className={`h-2 w-2 rounded-full ${connectionState === 'connected' ? 'bg-emerald-500' : connectionState === 'reconnecting' ? 'bg-amber-500' : 'bg-muted-foreground'}`} aria-hidden="true" />
          {connectionState === 'connected' ? t('monitoring.live') : connectionState === 'reconnecting' ? t('monitoring.reconnecting') : t('monitoring.connecting')}
          {visibleHistory.length > 0 && <span>· {visibleHistory.length} {t('monitoring.samples')}</span>}
        </div>
      </div>

      {loading && visibleHistory.length === 0 ? (
        <Card><CardContent className="flex h-64 items-center justify-center text-xs text-muted-foreground">{t('monitoring.loading')}</CardContent></Card>
      ) : !activeEnvId ? (
        <Card><CardContent className="flex h-64 items-center justify-center text-xs text-muted-foreground">{t('monitoring.noServer')}</CardContent></Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <MetricLineChart
            title={t('overview.cpu')}
            points={visibleHistory}
            series={[{ label: t('overview.cpu'), color: '#3b82f6', value: (point) => point.cpuUsagePercent }]}
            fixedMax={100}
            formatValue={formatPercent}
            language={lang}
          />
          <MetricLineChart
            title={t('overview.memory')}
            points={visibleHistory}
            series={[{ label: t('overview.memory'), color: '#10b981', value: (point) => point.memoryUsagePercent }]}
            fixedMax={100}
            formatValue={formatPercent}
            language={lang}
          />
          <MetricLineChart
            title={t('overview.disk')}
            points={visibleHistory}
            series={[{ label: t('overview.disk'), color: '#f59e0b', value: (point) => point.diskUsagePercent }]}
            fixedMax={100}
            formatValue={formatPercent}
            language={lang}
          />
          <MetricLineChart
            title={t('overview.network')}
            points={visibleHistory}
            series={[
              { label: t('monitoring.received'), color: '#3b82f6', value: (point) => point.networkRxBytesPerSec },
              { label: t('monitoring.sent'), color: '#10b981', value: (point) => point.networkTxBytesPerSec },
            ]}
            formatValue={formatRate}
            language={lang}
          />
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        {t('monitoring.retentionNote')}
        {latest && <span className="ml-1">{t('monitoring.updatedAt')}: {formatTime(latest.timestamp, lang)}</span>}
      </p>
    </div>
  );
}
