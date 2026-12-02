import * as React from 'react';
import {
  Activity,
  FileText,
  Pause,
  Pin,
  Play,
  RefreshCw,
  RotateCw,
  Search,
  Server,
  Square,
  Trash2,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { cn, formatBytes } from '@/lib/utils';
import type { LogLine, VmServiceDetailDto, VmServiceDto } from '@/types/api';

const MAX_LOG_BUFFER = 1500;

const SYSTEM_UNIT_PREFIXES = [
  'systemd-',
  'dbus',
  'udev',
  'plymouth',
  'snapd',
  'snap.',
  'getty@',
  'serial-getty@',
  'console-getty',
  'user@',
  'user-runtime-dir@',
  'cloud-',
  'kmod',
  'lvm2',
  'dm-',
  'blk-availability',
  'apparmor',
  'apport',
  'accounts-daemon',
  'avahi-',
  'bluetooth',
  'chrony',
  'cron',
  'cups',
  'e2scrub',
  'finalrd',
  'fstrim',
  'grub-',
  'irqbalance',
  'iscsid',
  'keyboard-setup',
  'console-setup',
  'multipathd',
  'networkd-dispatcher',
  'open-iscsi',
  'packagekit',
  'polkit',
  'rpcbind',
  'rsyslog',
  'setvtrgb',
  'thermald',
  'udisks2',
  'ufw',
  'unattended-upgrades',
  'upower',
  'wpa_supplicant',
  'qemu-guest-agent',
  'open-vm-tools',
  'vgauth',
  'ModemManager',
  'NetworkManager',
  'ssh.',
  'sshd.',
  'networking.',
  'alsa-',
  'cryptdisks',
  'hwclock',
  'kdump',
  'motd-news',
  'ua-timer',
  'ubuntu-advantage',
];

function isSystemService(unit: string): boolean {
  const lower = unit.toLowerCase();
  return SYSTEM_UNIT_PREFIXES.some((prefix) => lower.startsWith(prefix.toLowerCase()));
}

export function ServicesPage() {
  const { environments, activeEnvId, activeEnv, setActiveEnvId, refreshEnvironments } = useEnvironment();
  const { t } = useLanguage();
  const { pushToast } = useToast();

  const isLocal = activeEnv.type === 'LOCAL';
  const remoteTargets = React.useMemo(
    () => environments.filter((e) => e.type === 'SSH_LINUX'),
    [environments],
  );
  const pinnedSet = React.useMemo(
    () => new Set((activeEnv.pinnedServices ?? []).map((s) => s.toLowerCase())),
    [activeEnv.pinnedServices],
  );

  const [services, setServices] = React.useState<VmServiceDto[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [stateFilter, setStateFilter] = React.useState<'all' | 'active' | 'failed'>('all');
  const [hideSystem, setHideSystem] = React.useState(true);

  const [selectedUnit, setSelectedUnit] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<VmServiceDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  // Restart service confirmation
  const [restartTarget, setRestartTarget] = React.useState<string | null>(null);
  const [restarting, setRestarting] = React.useState(false);

  // Custom Log File mode
  const [logMode, setLogMode] = React.useState<'systemd' | 'file'>('systemd');
  const [customFilePath, setCustomFilePath] = React.useState('/var/log/nginx/error.log');
  const [activeFilePath, setActiveFilePath] = React.useState<string | null>(null);

  // Journalctl logs + live SSE stream
  const [logs, setLogs] = React.useState<LogLine[]>([]);
  const [logsLoading, setLogsLoading] = React.useState(false);
  const [streamState, setStreamState] = React.useState<'idle' | 'connected' | 'paused'>('idle');
  const [logFilter, setLogFilter] = React.useState('');
  const [autoScroll, setAutoScroll] = React.useState(true);

  const esRef = React.useRef<EventSource | null>(null);
  const pausedRef = React.useRef(false);
  const logViewportRef = React.useRef<HTMLDivElement | null>(null);

  const stopStream = React.useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    pausedRef.current = false;
    setStreamState('idle');
  }, []);

  const loadServices = React.useCallback(async () => {
    if (isLocal) {
      setServices([]);
      setSelectedUnit(null);
      setDetail(null);
      setLogs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getVmServices(activeEnvId);
      setServices(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load systemd services');
    } finally {
      setLoading(false);
    }
  }, [activeEnvId, isLocal]);

  React.useEffect(() => {
    stopStream();
    setSelectedUnit(null);
    setDetail(null);
    setLogs([]);
    void loadServices();
    return () => stopStream();
  }, [activeEnvId, loadServices, stopStream]);

  const selectService = React.useCallback(
    async (unit: string) => {
      stopStream();
      setLogMode('systemd');
      setActiveFilePath(null);
      setSelectedUnit(unit);
      setDetailLoading(true);
      setLogsLoading(true);
      try {
        const [d, l] = await Promise.all([
          apiClient.getVmServiceDetail(unit, activeEnvId),
          apiClient.getVmServiceLogs(unit, 200, activeEnvId),
        ]);
        setDetail(d);
        setLogs(l.lines);
      } catch (err) {
        const msg = err instanceof ApiClientError ? err.message : 'Failed to load service details';
        pushToast({ title: unit, description: msg, variant: 'error' });
      } finally {
        setDetailLoading(false);
        setLogsLoading(false);
      }
    },
    [activeEnvId, pushToast, stopStream],
  );

  const startLiveStream = () => {
    if (logMode === 'systemd' && !selectedUnit) return;
    if (logMode === 'file' && !activeFilePath) return;
    stopStream();
    const url =
      logMode === 'file' && activeFilePath
        ? apiClient.getVmFileLogStreamUrl(activeFilePath, 100, activeEnvId)
        : apiClient.getVmServiceLogStreamUrl(selectedUnit!, 100, activeEnvId);
    const es = new EventSource(url);
    esRef.current = es;
    setStreamState('connected');

    es.addEventListener('log', (evt) => {
      if (pausedRef.current) return;
      try {
        const line = JSON.parse((evt as MessageEvent).data) as LogLine;
        setLogs((prev) => {
          const next = [...prev, line];
          return next.length > MAX_LOG_BUFFER ? next.slice(next.length - MAX_LOG_BUFFER) : next;
        });
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('status', (evt) => {
      try {
        const st = JSON.parse((evt as MessageEvent).data) as { connected: boolean; message: string };
        if (!st.connected) {
          stopStream();
        }
      } catch {
        // Ignore
      }
    });

    es.onerror = () => {
      stopStream();
    };
  };

  const fetchCustomFileLogs = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPath = customFilePath.trim();
    if (!targetPath) return;
    stopStream();
    setLogMode('file');
    setActiveFilePath(targetPath);
    setLogsLoading(true);
    try {
      const res = await apiClient.getVmFileLogs(targetPath, 200, activeEnvId);
      setLogs(res.lines);
    } catch (err) {
      pushToast({
        title: `Failed to read ${targetPath}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setLogsLoading(false);
    }
  };

  const handleRestartConfirm = async () => {
    if (!restartTarget) return;
    setRestarting(true);
    try {
      const res = await apiClient.restartVmService(restartTarget, activeEnvId);
      pushToast({ title: res.message, variant: 'success' });
      setRestartTarget(null);
      await loadServices();
      if (selectedUnit === restartTarget) {
        await selectService(restartTarget);
      }
    } catch (err) {
      pushToast({
        title: `Restart failed for ${restartTarget}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setRestarting(false);
    }
  };

  const togglePause = () => {
    if (streamState === 'connected') {
      pausedRef.current = true;
      setStreamState('paused');
    } else if (streamState === 'paused') {
      pausedRef.current = false;
      setStreamState('connected');
    }
  };

  React.useEffect(() => {
    if (autoScroll && logViewportRef.current) {
      logViewportRef.current.scrollTop = logViewportRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const togglePinService = async (unit: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const current = activeEnv.pinnedServices ?? [];
    const exists = current.some((s) => s.toLowerCase() === unit.toLowerCase());
    const next = exists
      ? current.filter((s) => s.toLowerCase() !== unit.toLowerCase())
      : [...current, unit];
    try {
      await apiClient.updatePinnedServices(activeEnvId, next);
      await refreshEnvironments();
      pushToast({
        title: exists ? `Unpinned ${unit}` : `Pinned ${unit} to ${activeEnv.name}`,
        variant: 'default',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to update pinned services',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  };

  const filteredServices = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = services.filter((s) => {
      const isPinned = pinnedSet.has(s.unit.toLowerCase());
      if (hideSystem && !isPinned && s.activeState !== 'failed' && isSystemService(s.unit)) {
        return false;
      }
      if (stateFilter === 'active' && s.activeState !== 'active') return false;
      if (stateFilter === 'failed' && s.activeState !== 'failed') return false;
      if (!q) return true;
      return (
        s.unit.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
      );
    });
    return matched.sort((a, b) => {
      const aPinned = pinnedSet.has(a.unit.toLowerCase()) ? 0 : 1;
      const bPinned = pinnedSet.has(b.unit.toLowerCase()) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      return a.unit.localeCompare(b.unit);
    });
  }, [services, search, stateFilter, pinnedSet, hideSystem]);

  const filteredLogs = React.useMemo(() => {
    const q = logFilter.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => l.message.toLowerCase().includes(q));
  }, [logs, logFilter]);

  if (isLocal) {
    return (
      <EmptyState
        icon={<Server className="h-5 w-5" />}
        title="Select a remote Linux SSH server"
        description="Systemd service monitoring and live journalctl log streaming are available when a remote Ubuntu/Linux server or VM (e.g. DC-wifi or dc-app-01) is selected in the TopBar switcher."
      />
    );
  }

  if (error) {
    return <ErrorState title="Failed to load VM services" message={error} onRetry={() => void loadServices()} />;
  }

  return (
    <div className="space-y-4">
      {/* Quick VM / Server Switcher Bar + Custom Log File Tail */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
        {remoteTargets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-muted-foreground">{t('services.targetVm')}</span>
            {remoteTargets.map((target) => {
              const active = target.id === activeEnvId;
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => setActiveEnvId(target.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground font-medium'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-accent/50',
                  )}
                >
                  <Server className="h-3 w-3" />
                  {target.name}
                </button>
              );
            })}
          </div>
        )}
        <form onSubmit={fetchCustomFileLogs} className="flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <Input
            value={customFilePath}
            onChange={(e) => setCustomFilePath(e.target.value)}
            placeholder="/var/log/nginx/error.log"
            className="h-7 w-56 font-mono text-[11px]"
          />
          <Button type="submit" variant="outline" size="sm" className="h-7 px-2.5 text-[11px]">
            {t('services.tailFile')}
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Systemd Services List */}
      <Card className="lg:col-span-5 flex flex-col overflow-hidden">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="h-4 w-4 text-primary" />
            {t('services.title')} ({filteredServices.length})
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void loadServices()}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            {t('common.refresh')}
          </Button>
        </CardHeader>
        <div className="space-y-2 border-b border-border p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter units (e.g. wifi-backend, nginx, postgres)..."
              className="pl-8 h-8 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['all', 'active', 'failed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStateFilter(f)}
                  className={cn(
                    'rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors',
                    stateFilter === f
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideSystem}
                onChange={(e) => setHideSystem(e.target.checked)}
                className="rounded border-border"
              />
              {t('services.hideSystem')}
            </label>
          </div>
        </div>

        <div className="max-h-[600px] overflow-y-auto divide-y divide-border">
          {filteredServices.length === 0 && !loading ? (
            <p className="p-4 text-center text-xs text-muted-foreground">No matching systemd units found.</p>
          ) : (
            filteredServices.map((svc) => {
              const selected = selectedUnit === svc.unit;
              const isPinned = pinnedSet.has(svc.unit.toLowerCase());
              const badgeVariant =
                svc.activeState === 'active'
                  ? 'success'
                  : svc.activeState === 'failed'
                    ? 'destructive'
                    : 'muted';
              return (
                <div
                  key={svc.unit}
                  onClick={() => void selectService(svc.unit)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void selectService(svc.unit);
                    }
                  }}
                  className={cn(
                    'w-full px-3 py-2.5 text-left transition-colors hover:bg-accent/40 cursor-pointer',
                    selected && 'bg-accent/70',
                    isPinned && 'border-l-2 border-l-primary bg-primary/5',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isPinned && <Pin className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />}
                      <span className="truncate font-mono text-xs font-medium text-foreground">
                        {svc.unit}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge variant={badgeVariant} className="text-[10px]">
                        {svc.activeState}/{svc.subState}
                      </Badge>
                      <button
                        type="button"
                        onClick={(e) => void togglePinService(svc.unit, e)}
                        title={isPinned ? 'Unpin service' : 'Pin service to top for this server'}
                        className={cn(
                          'rounded p-1 hover:bg-accent',
                          isPinned ? 'text-primary' : 'text-muted-foreground',
                        )}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  {svc.description && (
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {svc.description}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Right: Service Detail / Custom File + Live Stream */}
      <Card className="lg:col-span-7 flex flex-col overflow-hidden">
        {!(logMode === 'file' ? activeFilePath : selectedUnit) ? (
          <CardContent className="flex min-h-[420px] items-center justify-center p-6">
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="Select a systemd service or tail a log file"
              description="Click any service on the left to inspect its PID, memory usage, and stream live journalctl logs — or enter an absolute log path above."
            />
          </CardContent>
        ) : (
          <>
            <CardHeader className="border-b border-border pb-3">
              <div className="min-w-0">
                <CardTitle className="truncate font-mono text-sm">
                  {logMode === 'file' ? activeFilePath : selectedUnit}
                </CardTitle>
                {logMode === 'systemd' && detail && (
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    State: {detail.activeState} ({detail.subState}) · PID: {detail.mainPid || 'N/A'}
                    {detail.memoryCurrentBytes != null && ` · Mem: ${formatBytes(detail.memoryCurrentBytes)}`}
                    {detail.activeEnterTimestamp && ` · Since: ${detail.activeEnterTimestamp}`}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {logMode === 'systemd' && selectedUnit && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRestartTarget(selectedUnit)}
                    title="Restart systemd service"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    {t('services.restart')}
                  </Button>
                )}
                {streamState === 'idle' ? (
                  <Button size="sm" onClick={startLiveStream} disabled={detailLoading}>
                    <Play className="h-3.5 w-3.5" />
                    {t('services.streamLive')}
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" size="sm" onClick={togglePause}>
                      {streamState === 'paused' ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </>
                      )}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={stopStream}>
                      <Square className="h-3.5 w-3.5" />
                      Stop
                    </Button>
                  </>
                )}
              </div>
            </CardHeader>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={logFilter}
                  onChange={(e) => setLogFilter(e.target.value)}
                  placeholder="Filter journalctl lines..."
                  className="h-7 pl-8 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1.5 text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoScroll}
                    onChange={(e) => setAutoScroll(e.target.checked)}
                    className="rounded border-border"
                  />
                  Auto-scroll
                </label>
                <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setLogs([])}>
                  <Trash2 className="h-3 w-3" />
                  Clear
                </Button>
              </div>
            </div>

            <div
              ref={logViewportRef}
              className="h-[500px] overflow-auto bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-200"
            >
              {logsLoading ? (
                <p className="text-zinc-400">Loading journalctl logs...</p>
              ) : filteredLogs.length === 0 ? (
                <p className="text-zinc-500">No log lines available.</p>
              ) : (
                filteredLogs.map((line, idx) => (
                  <div key={idx} className="whitespace-pre-wrap break-all hover:bg-zinc-900/70 px-1 rounded">
                    {line.timestamp && (
                      <span className="mr-2 text-zinc-500 select-none">{line.timestamp}</span>
                    )}
                    <span>{line.message}</span>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </Card>
      </div>

      <ConfirmDialog
        open={restartTarget !== null}
        onOpenChange={(open) => { if (!open) setRestartTarget(null); }}
        title={`Restart "${restartTarget ?? ''}"?`}
        description={`Runs systemctl restart ${restartTarget ?? ''} on ${activeEnv.name} and records an audit entry.`}
        confirmLabel="Restart Service"
        variant="destructive"
        loading={restarting}
        onConfirm={handleRestartConfirm}
      />
    </div>
  );
}
