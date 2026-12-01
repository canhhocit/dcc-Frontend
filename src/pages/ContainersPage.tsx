import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Container,
  Info,
  Loader2,
  Play,
  RefreshCw,
  RotateCw,
  ScrollText,
  Search,
  Square,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useToast } from '@/contexts/ToastContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Drawer, DrawerContent } from '@/components/ui/drawer';
import { Skeleton } from '@/components/ui/skeleton';
import { DockerOfflineBanner } from '@/components/common/DockerOfflineBanner';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { cn, formatBytes, formatPercent, formatTimestamp } from '@/lib/utils';
import type {
  ContainerDetail,
  ContainerStats,
  ContainerSummary,
  DockerStatus,
} from '@/types/api';

type StateFilter = 'all' | 'running' | 'stopped';

interface PendingAction {
  container: ContainerSummary;
  action: 'stop' | 'restart';
}

interface ContainerRowProps {
  container: ContainerSummary;
  stats?: ContainerStats;
  busyId: string | null;
  onStart: (container: ContainerSummary) => void;
  onRequestConfirm: (container: ContainerSummary, action: 'stop' | 'restart') => void;
  onInspect: (container: ContainerSummary) => void;
}

const ContainerRow = React.memo(function ContainerRow({
  container,
  stats,
  busyId,
  onStart,
  onRequestConfirm,
  onInspect,
}: ContainerRowProps) {
  const isRunning = container.state.toLowerCase() === 'running';
  const isBusy = busyId === container.id;

  return (
    <tr className="hover:bg-accent/30">
      <td className="px-4 py-2.5">
        <button
          type="button"
          onClick={() => onInspect(container)}
          className="text-left hover:underline"
        >
          <p className="font-medium text-foreground">{container.name}</p>
        </button>
        <p className="font-mono text-[11px] text-muted-foreground">{container.shortId}</p>
      </td>
      <td className="max-w-[220px] truncate px-4 py-2.5 font-mono text-[11px] text-muted-foreground" title={container.image}>
        {container.image}
      </td>
      <td className="px-4 py-2.5">
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={container.state} />
          <span className="text-[11px] text-muted-foreground">{container.status}</span>
        </div>
      </td>
      <td className="px-4 py-2.5">
        {container.ports.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {container.ports.slice(0, 3).map((p) => (
              <span
                key={p}
                className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
              >
                {p}
              </span>
            ))}
            {container.ports.length > 3 && (
              <span className="font-mono text-[10px] text-muted-foreground">
                +{container.ports.length - 3}
              </span>
            )}
          </div>
        ) : (
          <span className="font-mono text-[11px] text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right font-mono text-[11px] tabular-nums">
        {isRunning && stats ? (
          <div>
            <p className="text-foreground">{formatPercent(stats.cpuPercent)}</p>
            <p className="text-[10px] text-muted-foreground">
              {formatBytes(stats.memoryUsageBytes)} ({formatPercent(stats.memoryPercent)})
            </p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="px-4 py-2.5 text-right">
        <div className="inline-flex items-center justify-end gap-1">
          {!isRunning ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => onStart(container)}
              aria-label={`Start ${container.name}`}
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Start
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => onRequestConfirm(container, 'stop')}
                aria-label={`Stop ${container.name}`}
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                Stop
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => onRequestConfirm(container, 'restart')}
                aria-label={`Restart ${container.name}`}
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                Restart
              </Button>
            </>
          )}
          <Link
            to={`/logs?container=${encodeURIComponent(container.id)}`}
            className="inline-flex h-7 items-center gap-1 rounded border border-border bg-surface px-2 text-xs font-medium text-foreground hover:bg-accent"
            aria-label={`Logs for ${container.name}`}
          >
            <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
            Logs
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => onInspect(container)}
            aria-label={`Inspect ${container.name}`}
            title="Inspect container"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </td>
    </tr>
  );
});

export function ContainersPage() {
  const { refreshTick, setDockerStatus } = useAppStatus();
  const { activeEnvId } = useEnvironment();
  const { pushToast } = useToast();

  const [dockerStatus, setLocalDockerStatus] = React.useState<DockerStatus | null>(null);
  const [containers, setContainers] = React.useState<ContainerSummary[]>([]);
  const [statsById, setStatsById] = React.useState<Record<string, ContainerStats>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  const [search, setSearch] = React.useState('');
  const [stateFilter, setStateFilter] = React.useState<StateFilter>('all');
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [pendingAction, setPendingAction] = React.useState<PendingAction | null>(null);
  const [confirmLoading, setConfirmLoading] = React.useState(false);

  // Detail Drawer state
  const [selectedContainer, setSelectedContainer] = React.useState<ContainerSummary | null>(null);
  const [detail, setDetail] = React.useState<ContainerDetail | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);

  const fetchStats = React.useCallback(async () => {
    try {
      const list = await apiClient.getAllContainerStats(activeEnvId);
      const map: Record<string, ContainerStats> = {};
      for (const s of list) {
        map[s.containerId] = s;
      }
      setStatsById(map);
    } catch {
      // Non-critical stats failure
    }
  }, [activeEnvId]);

  const loadContainers = React.useCallback(async () => {
    setError(null);
    try {
      const status = await apiClient.getDockerStatus(activeEnvId);
      setLocalDockerStatus(status);
      setDockerStatus(status);

      if (!status.available) {
        setContainers([]);
        setStatsById({});
        setLoading(false);
        return;
      }

      const list = await apiClient.getContainers(true, activeEnvId);
      setContainers(list);
      setLoading(false);

      if (list.some((c) => c.state.toLowerCase() === 'running')) {
        void fetchStats();
      } else {
        setStatsById({});
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'DOCKER_UNAVAILABLE') {
        const offline: DockerStatus = {
          available: false,
          engineVersion: null,
          apiVersion: null,
          os: null,
          architecture: null,
          containersRunning: 0,
          containersPaused: 0,
          containersStopped: 0,
          imagesCount: 0,
          message: err.message,
        };
        setLocalDockerStatus(offline);
        setDockerStatus(offline);
        setContainers([]);
      } else {
        setError({
          message: err instanceof Error ? err.message : 'Failed to load containers',
          code: err instanceof ApiClientError ? err.code : undefined,
        });
      }
      setLoading(false);
    }
  }, [activeEnvId, fetchStats, setDockerStatus]);

  React.useEffect(() => {
    setLoading(true);
    setSelectedContainer(null);
    setDetail(null);
    setPendingAction(null);
    setContainers([]);
    setStatsById({});
  }, [activeEnvId]);

  React.useEffect(() => {
    void loadContainers();
  }, [loadContainers, refreshTick]);

  // Poll container stats every 5s when running containers exist
  React.useEffect(() => {
    if (!dockerStatus?.available) return;
    const hasRunning = containers.some((c) => c.state.toLowerCase() === 'running');
    if (!hasRunning) return;

    const timer = window.setInterval(() => {
      void fetchStats();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [containers, dockerStatus?.available, fetchStats]);

  const handleStart = React.useCallback(
    async (container: ContainerSummary) => {
      setBusyId(container.id);
      try {
        const res = await apiClient.startContainer(container.id, activeEnvId);
        pushToast({
          title: `Started ${container.name}`,
          description: res.message,
          variant: 'success',
        });
        await loadContainers();
      } catch (err) {
        pushToast({
          title: `Failed to start ${container.name}`,
          description: err instanceof Error ? err.message : 'Unknown error',
          variant: 'error',
        });
      } finally {
        setBusyId(null);
      }
    },
    [activeEnvId, loadContainers, pushToast],
  );

  const handleConfirmAction = React.useCallback(async () => {
    if (!pendingAction) return;
    setConfirmLoading(true);
    setBusyId(pendingAction.container.id);
    try {
      const res =
        pendingAction.action === 'stop'
          ? await apiClient.stopContainer(pendingAction.container.id, activeEnvId)
          : await apiClient.restartContainer(pendingAction.container.id, activeEnvId);
      pushToast({
        title: `${pendingAction.action === 'stop' ? 'Stopped' : 'Restarted'} ${pendingAction.container.name}`,
        description: res.message,
        variant: 'success',
      });
      setPendingAction(null);
      await loadContainers();
    } catch (err) {
      pushToast({
        title: `Failed to ${pendingAction.action} ${pendingAction.container.name}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setConfirmLoading(false);
      setBusyId(null);
    }
  }, [activeEnvId, loadContainers, pendingAction, pushToast]);

  const handleInspect = React.useCallback(
    async (container: ContainerSummary) => {
      setSelectedContainer(container);
      setDetail(null);
      setDetailError(null);
      setDetailLoading(true);
      try {
        const info = await apiClient.getContainerDetail(container.id, activeEnvId);
        setDetail(info);
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'Failed to load container details');
      } finally {
        setDetailLoading(false);
      }
    },
    [activeEnvId],
  );

  const counts = React.useMemo(() => {
    let running = 0;
    let stopped = 0;
    for (const c of containers) {
      if (c.state.toLowerCase() === 'running') running++;
      else stopped++;
    }
    return { all: containers.length, running, stopped };
  }, [containers]);

  const filteredContainers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return containers.filter((c) => {
      const isRunning = c.state.toLowerCase() === 'running';
      if (stateFilter === 'running' && !isRunning) return false;
      if (stateFilter === 'stopped' && isRunning) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.image.toLowerCase().includes(q) ||
        c.shortId.toLowerCase().includes(q)
      );
    });
  }, [containers, search, stateFilter]);

  if (loading) {
    return (
      <Card className="p-4 space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </Card>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Failed to load containers"
        message={error.message}
        code={error.code}
        onRetry={() => {
          setLoading(true);
          void loadContainers();
        }}
      />
    );
  }

  if (dockerStatus && !dockerStatus.available) {
    return (
      <DockerOfflineBanner
        message={dockerStatus.message}
        onRetry={() => {
          setLoading(true);
          void loadContainers();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, image, or ID..."
              aria-label="Search containers"
              className="pl-8"
            />
          </div>

          <div
            role="group"
            aria-label="Filter containers by state"
            className="inline-flex rounded-md border border-border bg-surface p-0.5"
          >
            {(
              [
                { key: 'all', label: 'All', count: counts.all },
                { key: 'running', label: 'Running', count: counts.running },
                { key: 'stopped', label: 'Stopped', count: counts.stopped },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStateFilter(tab.key)}
                aria-pressed={stateFilter === tab.key}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  stateFilter === tab.key
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-75">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        <Button variant="outline" size="sm" onClick={() => void loadContainers()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Container Table */}
      {filteredContainers.length === 0 ? (
        <EmptyState
          icon={<Container className="h-4 w-4" />}
          title={containers.length === 0 ? 'No containers found' : 'No matching containers'}
          description={
            containers.length === 0
              ? 'No local Docker containers exist yet. Pull an image or start a workload via Docker.'
              : 'Try adjusting your search query or state filter.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Container</th>
                  <th className="px-4 py-2.5">Image</th>
                  <th className="px-4 py-2.5">State</th>
                  <th className="px-4 py-2.5">Ports</th>
                  <th className="px-4 py-2.5 text-right">CPU / Mem</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredContainers.map((container) => (
                  <ContainerRow
                    key={container.id}
                    container={container}
                    stats={statsById[container.id] ?? statsById[container.shortId]}
                    busyId={busyId}
                    onStart={handleStart}
                    onRequestConfirm={(c, action) => setPendingAction({ container: c, action })}
                    onInspect={handleInspect}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirmation Dialog for Stop / Restart */}
      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={
          pendingAction?.action === 'stop'
            ? `Stop container "${pendingAction.container.name}"?`
            : `Restart container "${pendingAction?.container.name ?? ''}"?`
        }
        description={
          pendingAction?.action === 'stop'
            ? `This will send SIGTERM to container ${pendingAction.container.shortId} (${pendingAction.container.image}) and stop running processes.`
            : `This will stop and immediately restart container ${pendingAction?.container.shortId ?? ''}. Active connections will be interrupted.`
        }
        confirmLabel={pendingAction?.action === 'stop' ? 'Stop Container' : 'Restart Container'}
        variant={pendingAction?.action === 'stop' ? 'destructive' : 'default'}
        loading={confirmLoading}
        onConfirm={handleConfirmAction}
      />

      {/* Container Detail Drawer */}
      <Drawer
        open={selectedContainer !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedContainer(null);
        }}
      >
        <DrawerContent
          title={selectedContainer?.name ?? 'Container Details'}
          subtitle={selectedContainer ? `${selectedContainer.shortId} · ${selectedContainer.image}` : undefined}
        >
          {detailLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailError ? (
            <ErrorState
              title="Failed to inspect container"
              message={detailError}
              onRetry={() => selectedContainer && void handleInspect(selectedContainer)}
            />
          ) : detail ? (
            <div className="space-y-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={detail.state} />
                <Link
                  to={`/logs?container=${encodeURIComponent(detail.id)}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
                >
                  <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Logs
                </Link>
              </div>

              {/* Metadata */}
              <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-background p-3">
                <div className="col-span-2">
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Full ID</dt>
                  <dd className="mt-0.5 break-all font-mono text-[11px]">{detail.id}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Platform</dt>
                  <dd className="mt-0.5 font-mono">{detail.platform || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Restart Count</dt>
                  <dd className="mt-0.5 font-mono tabular-nums">{detail.restartCount}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Created</dt>
                  <dd className="mt-0.5 font-mono text-[11px]">{formatTimestamp(detail.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Started</dt>
                  <dd className="mt-0.5 font-mono text-[11px]">{formatTimestamp(detail.startedAt)}</dd>
                </div>
                {detail.command && (
                  <div className="col-span-2">
                    <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">Command</dt>
                    <dd className="mt-1 rounded bg-surface-elevated p-2 font-mono text-[11px] break-all">
                      {detail.command}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Ports */}
              <div>
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Ports ({detail.ports.length})
                </h4>
                {detail.ports.length > 0 ? (
                  <div className="space-y-1">
                    {detail.ports.map((p, idx) => (
                      <div
                        key={`${p.containerPort}-${p.hostPort}-${idx}`}
                        className="flex items-center justify-between rounded border border-border bg-background px-3 py-1.5 font-mono text-[11px]"
                      >
                        <span>
                          {p.containerPort}/{p.protocol}
                        </span>
                        <span className="text-muted-foreground">
                          {p.hostPort ? `${p.hostIp || '0.0.0.0'}:${p.hostPort}` : 'Unpublished'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No exposed ports.</p>
                )}
              </div>

              {/* Networks */}
              <div>
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Networks ({detail.networks.length})
                </h4>
                {detail.networks.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {detail.networks.map((n) => (
                      <Badge key={n} variant="outline" className="font-mono">
                        {n}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No attached networks.</p>
                )}
              </div>

              {/* Mounts */}
              <div>
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Mounts ({detail.mounts.length})
                </h4>
                {detail.mounts.length > 0 ? (
                  <div className="space-y-1.5">
                    {detail.mounts.map((m, idx) => (
                      <div
                        key={`${m.destination}-${idx}`}
                        className="rounded border border-border bg-background p-2.5 font-mono text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="muted">{m.type}</Badge>
                          <Badge variant={m.rw ? 'info' : 'outline'}>{m.rw ? 'RW' : 'RO'}</Badge>
                        </div>
                        <p className="mt-1.5 break-all text-muted-foreground">{m.source}</p>
                        <p className="mt-0.5 break-all text-foreground">-&gt; {m.destination}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No volume mounts.</p>
                )}
              </div>

              {/* Env Keys (redacted values) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Environment Keys ({detail.envKeys.length})
                  </h4>
                  <span className="text-[10px] text-muted-foreground">Values redacted</span>
                </div>
                {detail.envKeys.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {detail.envKeys.map((key) => (
                      <span
                        key={key}
                        className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px]"
                      >
                        {key}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No environment variables declared.</p>
                )}
              </div>

              {/* Labels */}
              <div>
                <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Labels ({Object.keys(detail.labels).length})
                </h4>
                {Object.keys(detail.labels).length > 0 ? (
                  <div className="divide-y divide-border rounded border border-border bg-background">
                    {Object.entries(detail.labels).map(([k, v]) => (
                      <div key={k} className="px-3 py-1.5 font-mono text-[11px]">
                        <p className="break-all text-muted-foreground">{k}</p>
                        <p className="mt-0.5 break-all text-foreground">{v}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No labels attached.</p>
                )}
              </div>
            </div>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
