import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Container,
  Cpu,
  HardDrive,
  MemoryStick,
  Network,
  Plug,
  Server,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useRootServerStatus } from '@/contexts/RootServerStatusContext';
import { useMetricsStream } from '@/hooks/useMetricsStream';
import { SparklineChart } from '@/components/charts/SparklineChart';
import { LoadTimeSeriesPanel } from '@/components/charts/LoadTimeSeriesPanel';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DeploymentSiteChecker } from '@/components/common/DeploymentSiteChecker';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  formatBytes,
  formatBytesPerSec,
  formatPercent,
  formatTimeShort,
  formatUptime,
} from '@/lib/utils';
import type {
  DockerStatus,
  EnvironmentSummaryDto,
  IntegrationStatus,
  SystemOverview,
} from '@/types/api';

export function OverviewPage() {
  const { settings, refreshTick, setHostname, setDockerStatus } = useAppStatus();
  const { environments, activeEnvId, activeEnv, setActiveEnvId } = useEnvironment();
  const { statuses: rootStatuses } = useRootServerStatus();
  const { t } = useLanguage();
  const [showRootClusters, setShowRootClusters] = React.useState(true);
  const maxPoints = settings?.metricsHistorySize ?? 60;

  const displayRootServers = React.useMemo(() => {
    const statusById = new Map(rootStatuses.map((s) => [s.envId, s]));
    const rootsFromEnvs = environments.filter(
      (e) => e.id !== 'local' && !e.jumpEnvId,
    );
    if (rootsFromEnvs.length === 0) {
      return rootStatuses.map((s) => ({
        envId: s.envId,
        name: s.name,
        host: s.host,
        port: s.port,
        state: s.status,
        latencyMs: s.latencyMs,
        timestamp: s.timestamp,
      }));
    }
    return rootsFromEnvs.map((env) => {
      const live = statusById.get(env.id);
      return {
        envId: env.id,
        name: env.name,
        host: env.host,
        port: env.port,
        state: live ? live.status : ('CHECKING' as const),
        latencyMs: live?.latencyMs ?? 0,
        timestamp: live?.timestamp ?? '',
      };
    });
  }, [environments, rootStatuses]);

  const [overview, setOverview] = React.useState<SystemOverview | null>(null);
  const [docker, setDocker] = React.useState<DockerStatus | null>(null);
  const [integrations, setIntegrations] = React.useState<IntegrationStatus[]>([]);
  const [envSummary, setEnvSummary] = React.useState<EnvironmentSummaryDto | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  // Instant offline detection from RootServerStatus SSE (avoids waiting on SSH timeout)
  const knownOfflineStatus = React.useMemo(() => {
    if (!activeEnvId || activeEnvId === 'local') return null;
    const direct = rootStatuses.find((s) => s.envId === activeEnvId);
    if (direct && direct.status === 'OFFLINE') return direct;
    if (activeEnv?.jumpEnvId) {
      const jump = rootStatuses.find((s) => s.envId === activeEnv.jumpEnvId);
      if (jump && jump.status === 'OFFLINE') return jump;
    }
    return null;
  }, [activeEnv, activeEnvId, rootStatuses]);

  const { history, latest, seedHistory } = useMetricsStream({
    enabled: !error && !knownOfflineStatus && Boolean(activeEnvId),
    maxPoints,
    envId: activeEnvId,
  });

  const loadData = React.useCallback(async () => {
    setError(null);
    if (!activeEnvId) {
      setOverview(null);
      setDocker(null);
      setLoading(false);
      return;
    }
    if (knownOfflineStatus) {
      setOverview(null);
      setDocker(null);
      setError({
        message: `Máy chủ ${knownOfflineStatus.name} (${knownOfflineStatus.host}:${knownOfflineStatus.port}) hiện đang tắt hoặc không phản hồi kết nối SSH.${knownOfflineStatus.error ? ` (${knownOfflineStatus.error})` : ''}`,
        code: 'SSH_HOST_OFFLINE',
      });
      setLoading(false);
      return;
    }
    const [overviewRes, historyRes, dockerRes, integrationsRes] = await Promise.allSettled([
      apiClient.getSystemOverview(activeEnvId),
      apiClient.getSystemHistory(maxPoints, activeEnvId),
      apiClient.getDockerStatus(activeEnvId),
      apiClient.getIntegrations(),
    ]);

    if (overviewRes.status === 'fulfilled') {
      setOverview(overviewRes.value);
      setHostname(overviewRes.value.host.hostname);
      if (historyRes.status === 'fulfilled' && historyRes.value.length > 0) {
        seedHistory(historyRes.value);
      } else {
        seedHistory([overviewRes.value.snapshot]);
      }
    } else {
      const err = overviewRes.reason;
      setOverview(null);
      setError({
        message: err instanceof Error ? err.message : 'Không thể kết nối SSH tới máy chủ này',
        code: err instanceof ApiClientError ? err.code : undefined,
      });
    }

    if (dockerRes.status === 'fulfilled') {
      setDocker(dockerRes.value);
      setDockerStatus(dockerRes.value);
    } else {
      setDocker(null);
    }

    if (integrationsRes.status === 'fulfilled') {
      setIntegrations(integrationsRes.value);
    }

    const hasCustomChecks =
      activeEnv.type === 'SSH_LINUX' &&
      ((activeEnv.pinnedServices?.length ?? 0) > 0 || Boolean(activeEnv.healthCheckUrl));
    if (hasCustomChecks && overviewRes.status === 'fulfilled') {
      apiClient
        .getEnvironmentSummary(activeEnvId)
        .then(setEnvSummary)
        .catch(() => setEnvSummary(null));
    } else {
      setEnvSummary(null);
    }

    setLoading(false);
  }, [activeEnv, activeEnvId, knownOfflineStatus, maxPoints, seedHistory, setDockerStatus, setHostname]);

  React.useEffect(() => {
    setLoading(true);
    setOverview(null);
    setDocker(null);
  }, [activeEnvId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData, refreshTick]);

  const activeSnapshot = latest ?? overview?.snapshot ?? null;

  const cpuSeries = React.useMemo(
    () => [
      {
        label: 'CPU',
        values: history.map((s) => s.cpuUsagePercent),
        strokeClass: 'stroke-blue-500',
        fillClass: 'fill-blue-500/10',
      },
    ],
    [history],
  );

  const memSeries = React.useMemo(
    () => [
      {
        label: 'Memory',
        values: history.map((s) => s.memoryUsagePercent),
        strokeClass: 'stroke-emerald-500',
        fillClass: 'fill-emerald-500/10',
      },
    ],
    [history],
  );

  const diskSeries = React.useMemo(
    () => [
      {
        label: 'Disk',
        values: history.map((s) => s.diskUsagePercent),
        strokeClass: 'stroke-amber-500',
        fillClass: 'fill-amber-500/10',
      },
    ],
    [history],
  );

  const netSeries = React.useMemo(
    () => [
      {
        label: 'RX',
        values: history.map((s) => s.networkRxBytesPerSec),
        strokeClass: 'stroke-blue-500',
        fillClass: 'fill-blue-500/10',
      },
      {
        label: 'TX',
        values: history.map((s) => s.networkTxBytesPerSec),
        strokeClass: 'stroke-emerald-500',
      },
    ],
    [history],
  );

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Đang kết nối máy chủ">
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-white px-4 py-2.5 text-xs text-muted-foreground">
          <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" aria-hidden="true" />
          <span>
            Đang kết nối SSH tới <strong className="text-foreground">{activeEnv?.name ?? activeEnvId}</strong>
            {activeEnv?.host ? <span className="ml-1 font-mono">({activeEnv.host}:{activeEnv.port})</span> : null}
            … (tự động báo lỗi sau tối đa 4 giây nếu máy đang tắt)
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3 p-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-14 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!activeEnvId) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center py-12 text-center space-y-3">
          <Server className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-foreground">Chưa chọn máy chủ giám sát</h2>
            <p className="max-w-md text-xs text-muted-foreground">
              Chọn hoặc thêm máy chủ SSH ở mục Máy chủ để bắt đầu theo dõi tài nguyên và dịch vụ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/servers"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Quản lý máy chủ
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error && !overview) {
    const onlineRoots = displayRootServers.filter((s) => s.state === 'ONLINE' && s.envId !== activeEnvId);
    return (
      <div className="space-y-4">
        <DeploymentSiteChecker />
        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Máy chủ {activeEnv?.name ?? activeEnvId} đang tắt hoặc không phản hồi SSH
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  {error.message}
                </p>
                <p className="text-[11px] text-amber-800">
                  Lưu ý: Nếu máy chủ này là máy dự phòng Cold Standby (ví dụ <span className="font-mono">dr-standby-01</span>) hoặc đang trong kịch bản diễn tập tắt máy/rút mạng, đây là trạng thái đúng thực tế.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadData();
                }}
                className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-slate-50"
              >
                Thử kết nối lại
              </button>
            </div>
            {onlineRoots.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3">
                <span className="text-[11px] font-medium text-muted-foreground">Chuyển nhanh sang máy chủ đang hoạt động:</span>
                {onlineRoots.map((srv) => (
                  <button
                    key={srv.envId}
                    type="button"
                    onClick={() => setActiveEnvId(srv.envId)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    <span>{srv.name}</span>
                    <span className="font-mono text-[10px] opacity-80">{srv.host}</span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live stream bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {activeSnapshot && (
          <span className="font-mono text-[11px] tabular-nums">
            Updated {formatTimeShort(activeSnapshot.timestamp)}
          </span>
        )}
      </div>

      {/* Portal WiFi Deployment Site Checker */}
      <DeploymentSiteChecker />

      {/* Realtime Root Cluster Status (DC / DR) */}
      {displayRootServers.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 py-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-xs font-semibold">
                <Server className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{t('overview.rootClusterTitle')}</span>
              </CardTitle>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {t('overview.rootClusterSub')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  displayRootServers.some((s) => s.state === 'OFFLINE')
                    ? 'destructive'
                    : displayRootServers.every((s) => s.state === 'ONLINE')
                      ? 'success'
                      : 'outline'
                }
              >
                {displayRootServers.filter((s) => s.state === 'ONLINE').length} /{' '}
                {displayRootServers.length} {t('overview.onlineCount')}
              </Badge>
              <button
                type="button"
                onClick={() => setShowRootClusters((prev) => !prev)}
                className="rounded border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                {showRootClusters ? t('overview.hide') : t('overview.show')}
              </button>
            </div>
          </CardHeader>
          {showRootClusters && (
            <CardContent className="pt-0">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {displayRootServers.map((srv) => {
                  const isOnline = srv.state === 'ONLINE';
                  const isOffline = srv.state === 'OFFLINE';
                  const isSelected = activeEnvId === srv.envId;
                  return (
                    <button
                      key={srv.envId}
                      type="button"
                      onClick={() => setActiveEnvId(srv.envId)}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? 'border-primary bg-primary/5'
                          : isOffline
                            ? 'border-destructive/50 bg-destructive/5 hover:bg-destructive/10'
                            : 'border-border bg-background hover:bg-accent/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                              isOnline
                                ? 'bg-emerald-500 animate-pulse'
                                : isOffline
                                  ? 'bg-red-500'
                                  : 'bg-amber-400 animate-pulse'
                            }`}
                          />
                          <span className="truncate text-xs font-semibold text-foreground">
                            {srv.name}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                          {srv.host}:{srv.port}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[10px]">
                        <div
                          className={`font-semibold ${
                            isOnline
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isOffline
                                ? 'text-destructive'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isOnline ? 'ACTIVE' : isOffline ? 'DEACTIVE' : 'CHECKING'}
                        </div>
                        <div className="text-muted-foreground">
                          {isOnline
                            ? `${srv.latencyMs} ms`
                            : isOffline && srv.timestamp
                              ? formatTimeShort(srv.timestamp)
                              : '...'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium">{t('overview.cpu')}</span>
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {formatPercent(activeSnapshot?.cpuUsagePercent)}
              </span>
              {overview && (
                <span className="font-mono text-[11px] text-muted-foreground">
                  {overview.host.physicalCores}C / {overview.host.logicalCores}T
                </span>
              )}
            </div>
            <div className="mt-3">
              <SparklineChart
                series={cpuSeries}
                min={0}
                max={100}
                ariaLabel="CPU usage percentage history"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium">{t('overview.memory')}</span>
              <MemoryStick className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {formatPercent(activeSnapshot?.memoryUsagePercent)}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {formatBytes(activeSnapshot?.memoryUsedBytes)} /{' '}
                {formatBytes(activeSnapshot?.memoryTotalBytes)}
              </span>
            </div>
            <div className="mt-3">
              <SparklineChart
                series={memSeries}
                min={0}
                max={100}
                ariaLabel="Memory usage percentage history"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium">{t('overview.disk')}</span>
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tabular-nums text-foreground">
                {formatPercent(activeSnapshot?.diskUsagePercent)}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {formatBytes(activeSnapshot?.diskUsedBytes)} /{' '}
                {formatBytes(activeSnapshot?.diskTotalBytes)}
              </span>
            </div>
            <div className="mt-3">
              <SparklineChart
                series={diskSeries}
                min={0}
                max={100}
                ariaLabel="Disk usage percentage history"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-medium">{t('overview.network')}</span>
              <Network className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2 font-mono text-xs tabular-nums">
              <span className="inline-flex items-center gap-1 text-foreground">
                <ArrowDown className="h-3 w-3 text-blue-500" aria-hidden="true" />
                <strong className="text-sm font-semibold">
                  {formatBytesPerSec(activeSnapshot?.networkRxBytesPerSec)}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <ArrowUp className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                <span>{formatBytesPerSec(activeSnapshot?.networkTxBytesPerSec)}</span>
              </span>
            </div>
            <div className="mt-3">
              <SparklineChart
                series={netSeries}
                min={0}
                ariaLabel="Network RX and TX bytes per second history"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grafana-style Load & Connections Time-Series Panel */}
      <LoadTimeSeriesPanel
        history={history}
        serverLabel={overview?.host.hostname ?? activeEnvId ?? 'local'}
      />

      {/* Host Details & Docker Engine Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              {t('overview.host')}
            </CardTitle>
            {overview && (
              <span className="font-mono text-[11px] text-muted-foreground">
                Uptime {formatUptime(overview.host.uptimeSeconds)}
              </span>
            )}
          </CardHeader>
          <CardContent>
            {overview ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Hostname</dt>
                  <dd className="mt-0.5 truncate font-mono text-foreground">
                    {overview.host.hostname}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Operating System</dt>
                  <dd className="mt-0.5 truncate font-mono text-foreground">
                    {overview.host.osName} {overview.host.osVersion}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Architecture</dt>
                  <dd className="mt-0.5 font-mono text-foreground">
                    {overview.host.architecture}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">CPU Topology</dt>
                  <dd className="mt-0.5 font-mono text-foreground">
                    {overview.host.physicalCores} physical / {overview.host.logicalCores} logical
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] text-muted-foreground">Processor</dt>
                  <dd className="mt-0.5 truncate font-mono text-foreground" title={overview.host.cpuModel}>
                    {overview.host.cpuModel}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-muted-foreground">Host details unavailable.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Container className="h-3.5 w-3.5" aria-hidden="true" />
              {t('overview.dockerSummary')}
            </CardTitle>
            {docker && (
              <StatusBadge status={docker.available ? 'connected' : 'offline'} />
            )}
          </CardHeader>
          <CardContent>
            {docker?.available ? (
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-md border border-border bg-background p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Running
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-500">
                      {docker.containersRunning}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-background p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Paused
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-500">
                      {docker.containersPaused}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-background p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Stopped
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                      {docker.containersStopped}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-background p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Images
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                      {docker.imagesCount}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-mono text-[11px]">
                    Engine {docker.engineVersion ?? '—'} (API {docker.apiVersion ?? '—'}) ·{' '}
                    {docker.os ?? '—'}/{docker.architecture ?? '—'}
                  </span>
                  <Link
                    to="/containers"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Manage containers
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-muted-foreground">
                  {docker?.message ||
                    'Docker Engine is not reachable. Local host metrics remain operational.'}
                </p>
                <div className="flex items-center gap-3">
                  <Link
                    to="/settings"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Configure Docker CLI path
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Disk Volumes & Integrations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              {t('overview.volumes')}
            </CardTitle>
            <span className="font-mono text-[11px] text-muted-foreground">
              {activeSnapshot?.disks?.length ?? 0} mounted
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/50 text-[11px] font-medium text-muted-foreground">
                    <th className="px-4 py-2">Volume</th>
                    <th className="px-4 py-2">Mount</th>
                    <th className="px-4 py-2 text-right">Used / Total</th>
                    <th className="px-4 py-2 text-right">Usage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {activeSnapshot?.disks && activeSnapshot.disks.length > 0 ? (
                    activeSnapshot.disks.map((disk) => (
                      <tr key={`${disk.name}-${disk.mount}`} className="hover:bg-accent/30">
                        <td className="px-4 py-2.5 font-medium text-foreground">{disk.name}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                          {disk.mount}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                          {formatBytes(disk.usedBytes)} / {formatBytes(disk.totalBytes)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${
                                  disk.usagePercent >= 90
                                    ? 'bg-red-500'
                                    : disk.usagePercent >= 75
                                      ? 'bg-amber-500'
                                      : 'bg-primary'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, disk.usagePercent))}%` }}
                              />
                            </div>
                            <span className="w-11 font-mono text-[11px] tabular-nums text-foreground">
                              {formatPercent(disk.usagePercent)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                        No disk volume telemetry reported.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plug className="h-3.5 w-3.5" aria-hidden="true" />
              {t('overview.integrations')}
            </CardTitle>
            <Link
              to="/settings"
              className="text-[11px] font-medium text-primary hover:underline"
            >
              Details
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {integrations.length > 0 ? (
              integrations.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{item.name}</p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">{item.category}</span>
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))
            ) : (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                No integrations registered.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {envSummary && (envSummary.pinnedServices.length > 0 || envSummary.healthChecked) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t('overview.customChecks')} · {activeEnv.name}
            </CardTitle>
            <Link to="/services" className="text-[11px] font-medium text-primary hover:underline">
              Open VM Services & Logs
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {envSummary.pinnedServices.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {envSummary.pinnedServices.map((svc) => (
                  <div
                    key={svc.unit}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-foreground">
                        {svc.unit}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        PID: {svc.mainPid || 'N/A'}
                      </p>
                    </div>
                    <Badge
                      variant={
                        svc.activeState === 'active'
                          ? 'success'
                          : svc.activeState === 'failed'
                            ? 'destructive'
                            : 'muted'
                      }
                    >
                      {svc.activeState}/{svc.subState}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
            {envSummary.healthChecked && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-xs">
                <span className="font-mono text-[11px] text-muted-foreground truncate">
                  Health URL: {envSummary.healthCheckUrl}
                </span>
                <Badge variant={envSummary.healthHealthy ? 'success' : 'destructive'}>
                  HTTP {envSummary.healthStatusCode ?? 'ERR'} ({envSummary.healthLatencyMs} ms)
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
