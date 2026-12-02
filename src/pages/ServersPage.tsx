import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  ExternalLink,
  Fingerprint,
  GitBranch,
  Hammer,
  Loader2,
  Monitor,
  Pencil,
  Pin,
  PlugZap,
  Plus,
  Radar,
  RefreshCw,
  Server,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import {
  LOCAL_ENVIRONMENT_ID,
  useEnvironment,
} from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { ServerFormModal } from '@/components/servers/ServerFormModal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { cn } from '@/lib/utils';
import type {
  DeployMonitorDto,
  DeployMonitorStatusDto,
  DiscoveredVmDto,
  EnvironmentDto,
  EnvironmentSummaryDto,
  EnvironmentTestResultDto,
  SshAuthType,
  VmTelemetryDto,
} from '@/types/api';

const AUTH_LABELS: Record<SshAuthType, string> = {
  NONE: 'Local',
  PASSWORD: 'Password',
  KEY_PATH: 'Key Path',
  PRIVATE_KEY: 'Private Key',
};

function truncateFingerprint(fp: string | null): string {
  if (!fp) return 'Not pinned';
  if (fp.length <= 24) return fp;
  return `${fp.slice(0, 14)}...${fp.slice(-6)}`;
}

function formatRelativeTime(timestampMs: number | null | undefined): string {
  if (!timestampMs) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function formatDurationMs(durationMs: number | null | undefined): string {
  if (durationMs == null || durationMs <= 0) return '—';
  const sec = Math.round(durationMs / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}m ${rem}s`;
}

function formatGiB(bytes: number | null | undefined, decimals = 2): string {
  if (bytes == null || bytes <= 0) return '—';
  const gib = bytes / (1024 * 1024 * 1024);
  return `${gib.toFixed(decimals)} GiB`;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function formatStartedAtVn(raw: string | null | undefined): string {
  if (!raw) return '—';
  const match = raw.trim().match(/^([A-Za-z]{3})\s+(\d{1,2})\s+(\d{2}:\d{2})$/);
  if (!match) return raw;
  const month = MONTH_MAP[match[1].toLowerCase()];
  if (!month) return raw;
  const day = match[2].padStart(2, '0');
  return `${day}/${month} ${match[3]}`;
}

function formatBuildTimeVn(ts: number | null | undefined): string {
  if (!ts) return '—';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(ts));
  } catch {
    return formatRelativeTime(ts);
  }
}

function buildResultVariant(
  status: DeployMonitorStatusDto,
): 'success' | 'destructive' | 'warning' | 'muted' {
  if (status.lastBuildBuilding) return 'warning';
  switch ((status.lastBuildResult ?? '').toUpperCase()) {
    case 'SUCCESS':
      return 'success';
    case 'FAILURE':
    case 'FAILED':
      return 'destructive';
    case 'UNSTABLE':
    case 'ABORTED':
      return 'warning';
    default:
      return 'muted';
  }
}

export function ServersPage() {
  const navigate = useNavigate();
  const {
    environments,
    activeEnvId,
    setActiveEnvId,
    refreshEnvironments,
    loading: envLoading,
  } = useEnvironment();
  const { pushToast } = useToast();
  const { t, lang } = useLanguage();

  const [collapsedHosts, setCollapsedHosts] = React.useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('dcc.collapsedHosts');
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleHostVms = React.useCallback((hostId: string) => {
    setCollapsedHosts((prev) => {
      const next = { ...prev, [hostId]: !prev[hostId] };
      try {
        localStorage.setItem('dcc.collapsedHosts', JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingServer, setEditingServer] = React.useState<EnvironmentDto | null>(null);

  const [deleteTarget, setDeleteTarget] = React.useState<EnvironmentDto | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [testResults, setTestResults] = React.useState<Record<string, EnvironmentTestResultDto>>({});
  const [envSummaries, setEnvSummaries] = React.useState<Record<string, EnvironmentSummaryDto>>({});

  // Deploy monitors & latest build statuses linked to Hosts/VMs
  const [monitors, setMonitors] = React.useState<DeployMonitorDto[]>([]);
  const [monitorStatuses, setMonitorStatuses] = React.useState<Record<string, DeployMonitorStatusDto>>({});
  const [checkingMonitorIds, setCheckingMonitorIds] = React.useState<Record<string, boolean>>({});
  const [checkingEnvId, setCheckingEnvId] = React.useState<string | null>(null);

  // Auto-discovered VMs & live hypervisor telemetry per host ID
  const [discoveringId, setDiscoveringId] = React.useState<string | null>(null);
  const [discoveredByHost, setDiscoveredByHost] = React.useState<Record<string, DiscoveredVmDto[]>>({});
  const [vmTelemetryByHost, setVmTelemetryByHost] = React.useState<Record<string, VmTelemetryDto[]>>({});
  const [loadingTelemetryId, setLoadingTelemetryId] = React.useState<string | null>(null);
  const [vmIpOverrides, setVmIpOverrides] = React.useState<Record<string, string>>({});
  const [importingVmKey, setImportingVmKey] = React.useState<string | null>(null);

  const loadMonitors = React.useCallback(async () => {
    try {
      const list = await apiClient.getDeployMonitors();
      setMonitors(Array.isArray(list) ? list : []);
    } catch {
      // Optional CI/CD linkage: keep silent if CI/CD is not configured or unavailable
    }
  }, []);

  React.useEffect(() => {
    void loadMonitors();
  }, [loadMonitors]);

  const checkSingleMonitor = React.useCallback(async (monitorId: string) => {
    setCheckingMonitorIds((prev) => ({ ...prev, [monitorId]: true }));
    try {
      const status = await apiClient.getDeployMonitorStatus(monitorId);
      setMonitorStatuses((prev) => ({ ...prev, [monitorId]: status }));
      return status;
    } catch (err) {
      pushToast({
        title: 'Build status check failed',
        description: err instanceof Error ? err.message : 'Unable to reach Jenkins / monitor',
        variant: 'error',
      });
      return null;
    } finally {
      setCheckingMonitorIds((prev) => ({ ...prev, [monitorId]: false }));
    }
  }, [pushToast]);

  const handleRefresh = React.useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await Promise.all([refreshEnvironments(), loadMonitors()]);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Failed to load environments',
        code: err instanceof ApiClientError ? err.code : undefined,
      });
    } finally {
      setRefreshing(false);
    }
  }, [refreshEnvironments, loadMonitors]);

  const handleSwitch = (env: EnvironmentDto, goTo?: string) => {
    if (env.id !== activeEnvId) {
      setActiveEnvId(env.id);
      pushToast({
        title: `Switched environment to ${env.name}`,
        description:
          env.type === 'LOCAL'
            ? 'Monitoring local workstation'
            : `${env.username ?? 'ssh'}@${env.host}:${env.port ?? 22}`,
        variant: 'default',
      });
    }
    if (goTo) {
      navigate(goTo);
    }
  };

  const handleTestSavedServer = async (env: EnvironmentDto) => {
    setTestingId(env.id);
    try {
      const result = await apiClient.testEnvironment({ environmentId: env.id });
      setTestResults((prev) => ({ ...prev, [env.id]: result }));
      pushToast({
        title: result.reachable ? `${env.name} is reachable` : `${env.name} connection failed`,
        description: result.reachable
          ? `${result.osName ?? 'Linux'} · ${result.latencyMs}ms · Docker ${result.dockerAvailable ? result.dockerVersion ?? 'OK' : 'unavailable'}`
          : result.message,
        variant: result.reachable ? 'success' : 'error',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection test failed';
      setTestResults((prev) => ({
        ...prev,
        [env.id]: {
          reachable: false,
          hostname: null,
          osName: null,
          kernel: null,
          dockerAvailable: false,
          dockerVersion: null,
          hostFingerprint: null,
          latencyMs: 0,
          message: msg,
        },
      }));
      pushToast({ title: `Test failed for ${env.name}`, description: msg, variant: 'error' });
    } finally {
      setTestingId(null);
    }
  };

  const handleDiscoverVms = async (hostEnv: EnvironmentDto) => {
    setDiscoveringId(hostEnv.id);
    try {
      const vms = await apiClient.discoverVms(hostEnv.id);
      setDiscoveredByHost((prev) => ({ ...prev, [hostEnv.id]: vms }));
      pushToast({
        title: vms.length > 0 ? `Found ${vms.length} VM(s) on ${hostEnv.name}` : `No VMs detected on ${hostEnv.name}`,
        description:
          vms.length > 0
            ? `Provider: ${vms[0].provider}`
            : 'Checked virsh (KVM), lxc, and qm (Proxmox).',
        variant: vms.length > 0 ? 'success' : 'default',
      });
    } catch (err) {
      pushToast({
        title: `VM discovery failed on ${hostEnv.name}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setDiscoveringId(null);
    }
  };

  const handleImportVm = async (hostEnv: EnvironmentDto, vm: DiscoveredVmDto) => {
    const key = `${hostEnv.id}:${vm.name}`;
    const targetHost = (vmIpOverrides[key] ?? vm.ipAddress ?? '').trim();
    if (!targetHost) {
      pushToast({
        title: `IP required for ${vm.name}`,
        description: 'Enter the internal IP or hostname of this VM first.',
        variant: 'error',
      });
      return;
    }

    setImportingVmKey(key);
    try {
      const created = await apiClient.importDiscoveredVm(hostEnv.id, {
        name: vm.name,
        host: targetHost,
        port: 22,
        inheritCredentials: true,
        dockerEnabled: false,
      });
      pushToast({
        title: `Connected "${created.name}" via ${hostEnv.name}`,
        description: `${created.username}@${created.host}:22`,
        variant: 'success',
      });
      await refreshEnvironments();
      await handleDiscoverVms(hostEnv);
      setActiveEnvId(created.id);
    } catch (err) {
      pushToast({
        title: `Failed to connect ${vm.name}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setImportingVmKey(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await apiClient.deleteEnvironment(deleteTarget.id);
      pushToast({ title: `Removed "${deleteTarget.name}"`, description: res.message, variant: 'success' });
      setDeleteTarget(null);
      await refreshEnvironments();
    } catch (err) {
      pushToast({
        title: `Failed to remove "${deleteTarget.name}"`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const localEnv =
    environments.find((e) => e.id === LOCAL_ENVIRONMENT_ID || e.type === 'LOCAL') ?? null;
  const remoteServers = environments.filter((e) => e.type === 'SSH_LINUX');
  const directHosts = remoteServers.filter((e) => !e.jumpEnvId);
  const vmsByJumpId = React.useMemo(() => {
    const map = new Map<string, EnvironmentDto[]>();
    for (const srv of remoteServers) {
      if (srv.jumpEnvId) {
        const list = map.get(srv.jumpEnvId) ?? [];
        list.push(srv);
        map.set(srv.jumpEnvId, list);
      }
    }
    return map;
  }, [remoteServers]);

  const monitorsByEnvId = React.useMemo(() => {
    const map = new Map<string, DeployMonitorDto[]>();
    for (const m of monitors) {
      if (m.environmentId) {
        const list = map.get(m.environmentId) ?? [];
        list.push(m);
        map.set(m.environmentId, list);
      }
    }
    return map;
  }, [monitors]);

  const totalVmsCount = React.useMemo(
    () => remoteServers.filter((e) => Boolean(e.jumpEnvId)).length,
    [remoteServers],
  );

  const handleCheckEnvStatusAndBuilds = async (env: EnvironmentDto) => {
    setCheckingEnvId(env.id);
    const linkedMonitors = monitorsByEnvId.get(env.id) ?? [];
    try {
      const testPromise = apiClient
        .testEnvironment({ environmentId: env.id })
        .then((res) => setTestResults((prev) => ({ ...prev, [env.id]: res })))
        .catch(() => {});

      const summaryPromise =
        (env.pinnedServices?.length > 0 || env.healthCheckUrl)
          ? apiClient
              .getEnvironmentSummary(env.id)
              .then((sum) => setEnvSummaries((prev) => ({ ...prev, [env.id]: sum })))
              .catch(() => {})
          : Promise.resolve();

      const monitorPromises = linkedMonitors.map((m) => checkSingleMonitor(m.id));
      await Promise.all([testPromise, summaryPromise, ...monitorPromises]);
    } finally {
      setCheckingEnvId(null);
    }
  };

  const handleCheckAllBuilds = async () => {
    if (monitors.length === 0) return;
    await Promise.all(monitors.map((m) => checkSingleMonitor(m.id)));
  };

  if (envLoading && environments.length === 0) {
    return (
      <Card className="p-4 space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-24 w-full" />
      </Card>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Failed to load servers"
        message={error.message}
        code={error.code}
        onRetry={() => void handleRefresh()}
      />
    );
  }

  const handleLoadVmTelemetry = async (host: EnvironmentDto) => {
    setLoadingTelemetryId(host.id);
    try {
      const list = await apiClient.getVmTelemetry(host.id);
      setVmTelemetryByHost((prev) => ({ ...prev, [host.id]: list }));
      // Auto-check linked deploy monitors so Last Build column populates
      const linkedMonitorIds = list
        .flatMap((vm) => (vm.linkedEnvId ? monitorsByEnvId.get(vm.linkedEnvId) ?? [] : []))
        .map((m) => m.id);
      if (linkedMonitorIds.length > 0) {
        void Promise.all(linkedMonitorIds.map((id) => checkSingleMonitor(id)));
      }
      if (list.length === 0) {
        pushToast({
          title: `No KVM/libvirt VMs found on ${host.name}`,
        });
      }
    } catch (err) {
      pushToast({
        title: `Failed to load VM telemetry on ${host.name}`,
        description: err instanceof Error ? err.message : 'SSH command failed',
        variant: 'error',
      });
    } finally {
      setLoadingTelemetryId(null);
    }
  };

  const renderServerActions = (server: EnvironmentDto, allowDiscover: boolean) => {
    const isActive = activeEnvId === server.id;
    const isTesting = testingId === server.id;
    const isDiscovering = discoveringId === server.id;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {isActive ? (
          <Button variant="outline" size="sm" disabled>
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            {lang === 'vi' ? 'Đang chọn' : 'Active'}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSwitch(server)}
            aria-label={`Switch to ${server.name}`}
          >
            {lang === 'vi' ? 'Chuyển' : 'Switch'}
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => handleSwitch(server, '/services')}
          title="Open VM Services & Live Journalctl Logs"
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
          {t('servers.servicesLogs')}
        </Button>

        {allowDiscover && (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={loadingTelemetryId === server.id}
              onClick={() => void handleLoadVmTelemetry(server)}
              title="Inspect live vCPU, RAM (RSS/Max), CPU %, and uptime of all VMs on this host"
            >
              {loadingTelemetryId === server.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {lang === 'vi' ? 'Thông số VM' : 'VM Telemetry'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isDiscovering}
              onClick={() => void handleDiscoverVms(server)}
              title="Auto-detect KVM / LXC / Proxmox VMs inside this host"
            >
              {isDiscovering ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t('servers.discover')}
            </Button>
          </>
        )}

        <Button
          variant="outline"
          size="sm"
          disabled={isTesting}
          onClick={() => void handleTestSavedServer(server)}
          aria-label={`Test connection to ${server.name}`}
        >
          {isTesting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Test
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            setEditingServer(server);
            setModalOpen(true);
          }}
          aria-label={`Edit ${server.name}`}
          title="Edit & customize server"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:text-destructive"
          onClick={() => setDeleteTarget(server)}
          aria-label={`Delete ${server.name}`}
          title="Delete server"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Add physical/VPS SSH hosts, auto-discover internal VMs (KVM / LXC / Proxmox), and customize pinned services per server.
        </p>

        <div className="flex items-center gap-2">
          {monitors.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCheckAllBuilds()}
              title="Check latest Jenkins build & deploy status for all linked VMs"
            >
              <Hammer className="h-3.5 w-3.5" aria-hidden="true" />
              Check All Builds
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              setEditingServer(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('servers.add')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
              aria-hidden="true"
            />
            {t('common.refresh')}
          </Button>
        </div>
      </div>

      {/* Infrastructure Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">SSH Hosts</p>
          <p className="mt-0.5 text-lg font-semibold text-foreground">{directHosts.length}</p>
        </Card>
        <Card className="px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">Managed VMs</p>
          <p className="mt-0.5 text-lg font-semibold text-foreground">{totalVmsCount}</p>
        </Card>
        <Card className="px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">Linked Build Monitors</p>
          <p className="mt-0.5 text-lg font-semibold text-foreground">{monitors.length}</p>
        </Card>
        <Card className="px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">Active Target</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-primary">
            {environments.find((e) => e.id === activeEnvId)?.name ?? 'Local'}
          </p>
        </Card>
      </div>

      {/* Built-in Local Machine Card */}
      {localEnv && (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="flex items-center gap-2 text-xs">
              <Monitor className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Local Workstation
            </CardTitle>
            <Badge variant="muted">Built-in</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-0 pb-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">{localEnv.name}</p>
                {activeEnvId === localEnv.id && <Badge variant="success">Active</Badge>}
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                127.0.0.1 · Direct OSHI telemetry & local Docker CLI
              </p>
            </div>
            <div>
              {activeEnvId === localEnv.id ? (
                <Button variant="outline" size="sm" disabled>
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Selected
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => handleSwitch(localEnv)}>
                  Switch to Local
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Remote SSH Hosts & Nested VMs */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          {lang === 'vi' ? 'Máy chủ SSH & VM từ xa' : 'Remote SSH Hosts & VMs'} ({remoteServers.length})
        </h2>

        {remoteServers.length === 0 ? (
          <EmptyState
            icon={<Server className="h-4 w-4" />}
            title={lang === 'vi' ? 'Chưa cấu hình máy chủ SSH từ xa' : 'No remote SSH servers configured'}
            description={
              lang === 'vi'
                ? 'Thêm máy chủ Ubuntu/Linux có IP và thông tin SSH để theo dõi tài nguyên, tìm VM nội bộ và xem log.'
                : 'Add an Ubuntu or Linux server with a public IP and SSH credentials to monitor host metrics, discover internal VMs, and stream live logs.'
            }
            action={
              <Button
                size="sm"
                onClick={() => {
                  setEditingServer(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add SSH Server
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {directHosts.map((host) => {
              const childVms = vmsByJumpId.get(host.id) ?? [];
              const discovered = discoveredByHost[host.id];
              const hostTest = testResults[host.id];
              const isHostActive = activeEnvId === host.id;

              return (
                <Card key={host.id} className={cn(isHostActive && 'border-primary/60')}>
                  <CardContent className="p-4 space-y-3">
                    {/* Host Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Server className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                          <span className="text-sm font-semibold text-foreground">{host.name}</span>
                          {isHostActive && <Badge variant="success">Active</Badge>}
                          <Badge variant="outline">{AUTH_LABELS[host.authType]}</Badge>
                          <Badge variant={host.dockerEnabled ? 'info' : 'muted'}>
                            Docker: {host.dockerEnabled ? 'On' : 'Off'}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
                          <span>{host.username}@{host.host}:{host.port ?? 22}</span>
                          <span className="inline-flex items-center gap-1" title={host.hostFingerprint ?? ''}>
                            <Fingerprint className="h-3 w-3" />
                            {truncateFingerprint(host.hostFingerprint)}
                          </span>
                        </div>
                        {(host.pinnedServices?.length > 0 || host.healthCheckUrl) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {host.pinnedServices?.map((svc) => (
                              <Badge key={svc} variant="muted" className="font-mono text-[10px]">
                                <Pin className="h-2.5 w-2.5 mr-1" />
                                {svc}
                              </Badge>
                            ))}
                            {host.healthCheckUrl && (
                              <Badge variant="outline" className="font-mono text-[10px]">
                                <Activity className="h-2.5 w-2.5 mr-1" />
                                {host.healthCheckUrl}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>

                      {renderServerActions(host, true)}
                    </div>

                    {hostTest && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          {hostTest.reachable ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-destructive" />
                          )}
                          <span>{hostTest.reachable ? `${hostTest.osName ?? 'Linux'} · ${hostTest.kernel ?? ''}` : hostTest.message}</span>
                        </div>
                        {hostTest.latencyMs > 0 && (
                          <Badge variant="muted" className="font-mono">{hostTest.latencyMs} ms</Badge>
                        )}
                      </div>
                    )}

                    {/* Discovered VMs Panel */}
                    {discovered && (
                      <div className="rounded-md border border-border bg-background/60 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Discovered VMs on {host.name} ({discovered.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDiscoveredByHost((prev) => {
                                const next = { ...prev };
                                delete next[host.id];
                                return next;
                              })
                            }
                            className="text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            Hide
                          </button>
                        </div>
                        {discovered.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No KVM (`virsh`), LXC, or Proxmox (`qm`) VMs found on this host.
                          </p>
                        ) : (
                          <div className="divide-y divide-border rounded border border-border">
                            {discovered.map((vm) => {
                              const key = `${host.id}:${vm.name}`;
                              const ipVal = vmIpOverrides[key] ?? vm.ipAddress ?? '';
                              const isImporting = importingVmKey === key;
                              return (
                                <div key={vm.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono font-medium">{vm.name}</span>
                                    <Badge variant={vm.state.toLowerCase().includes('run') ? 'success' : 'muted'} className="text-[10px]">
                                      {vm.state}
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px]">{vm.provider}</Badge>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {vm.alreadyAdded ? (
                                      <Badge variant="info">Connected</Badge>
                                    ) : (
                                      <>
                                        <Input
                                          value={ipVal}
                                          onChange={(e) =>
                                            setVmIpOverrides((prev) => ({ ...prev, [key]: e.target.value }))
                                          }
                                          placeholder="VM internal IP (e.g. 192.168.131.20)"
                                          className="h-7 w-48 font-mono text-[11px]"
                                        />
                                        <Button
                                          size="sm"
                                          disabled={isImporting}
                                          onClick={() => void handleImportVm(host, vm)}
                                        >
                                          {isImporting ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Plus className="h-3.5 w-3.5" />
                                          )}
                                          Connect
                                        </Button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Live VM Hypervisor Telemetry Table */}
                    {vmTelemetryByHost[host.id] && vmTelemetryByHost[host.id].length > 0 && (
                      <div className="rounded-lg border border-border bg-surface-elevated/40 overflow-hidden">
                        <div className="flex items-center justify-between border-b border-border px-3.5 py-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            VM Telemetry ({vmTelemetryByHost[host.id].length})
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-[11px]"
                            onClick={() =>
                              setVmTelemetryByHost((prev) => {
                                const next = { ...prev };
                                delete next[host.id];
                                return next;
                              })
                            }
                          >
                            {lang === 'vi' ? 'Ẩn' : 'Hide'}
                          </Button>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-border bg-muted/40 text-[11px] font-medium text-muted-foreground">
                                <th className="px-3.5 py-2">VM</th>
                                <th className="px-3.5 py-2">PID</th>
                                <th className="px-3.5 py-2 text-right">vCPU</th>
                                <th className="px-3.5 py-2 text-right">
                                  {lang === 'vi' ? 'RAM thực tế (RSS)' : 'RAM (RSS)'}
                                </th>
                                <th className="px-3.5 py-2 text-right">
                                  {lang === 'vi' ? 'RAM cấp phát (Max)' : 'Allocated (Max)'}
                                </th>
                                <th className="px-3.5 py-2 text-right">CPU</th>
                                <th className="px-3.5 py-2 text-right">
                                  {lang === 'vi' ? 'Thời điểm bật' : 'Started'}
                                </th>
                                <th className="px-3.5 py-2 text-right">
                                  {lang === 'vi' ? 'Lần build cuối' : 'Last Build'}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/70">
                              {vmTelemetryByHost[host.id].map((vm) => {
                                const linkedVm = vm.linkedEnvId
                                  ? environments.find((e) => e.id === vm.linkedEnvId)
                                  : undefined;
                                const vmMonitors = vm.linkedEnvId
                                  ? monitorsByEnvId.get(vm.linkedEnvId) ?? []
                                  : [];
                                const firstMon = vmMonitors[0];
                                const monStatus = firstMon ? monitorStatuses[firstMon.id] : undefined;
                                const isCheckingMon = firstMon ? Boolean(checkingMonitorIds[firstMon.id]) : false;
                                return (
                                  <tr key={vm.name} className="hover:bg-accent/30">
                                    <td className="px-3.5 py-2 font-mono font-medium text-foreground">
                                      {linkedVm ? (
                                        <button
                                          type="button"
                                          onClick={() => handleSwitch(linkedVm, '/')}
                                          className="text-primary hover:underline"
                                          title="Open Overview for this VM"
                                        >
                                          {vm.name}
                                        </button>
                                      ) : (
                                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                          <span>{vm.name}</span>
                                          <span className="rounded bg-muted px-1 py-0.5 font-sans text-[9px] font-normal">
                                            {lang === 'vi' ? 'Chưa gắn' : 'Unlinked'}
                                          </span>
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2 font-mono text-muted-foreground">
                                      {vm.pid ?? '—'}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-foreground">
                                      {vm.vcpus ?? '—'}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                                      <span className="text-primary">{formatGiB(vm.rssBytes)}</span>
                                      {vm.rssPercent != null && (
                                        <span className="ml-1 text-muted-foreground">({vm.rssPercent.toFixed(1)}%)</span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                                      <span className="text-foreground">{formatGiB(vm.currentMemoryBytes, 0)}</span>
                                      {vm.maxMemoryBytes != null && (
                                        <span className="ml-1 text-muted-foreground">
                                          ({formatGiB(vm.maxMemoryBytes, 0)})
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-primary">
                                      {vm.cpuPercent != null ? `${vm.cpuPercent.toFixed(1)}%` : '—'}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono text-muted-foreground">
                                      {formatStartedAtVn(vm.startedAt)}
                                    </td>
                                    <td className="px-3.5 py-2 text-right font-mono text-xs">
                                      {!firstMon ? (
                                        <span className="text-muted-foreground">—</span>
                                      ) : monStatus ? (
                                        <span className="inline-flex items-center gap-1.5">
                                          <Badge variant={buildResultVariant(monStatus)} className="text-[10px]">
                                            {monStatus.lastBuildNumber ? `#${monStatus.lastBuildNumber}` : ''}{' '}
                                            {monStatus.lastBuildBuilding ? 'BUILDING' : (monStatus.lastBuildResult ?? '—')}
                                          </Badge>
                                          <span className="text-[11px] text-muted-foreground">
                                            {formatBuildTimeVn(monStatus.lastBuildTimestamp)}
                                          </span>
                                        </span>
                                      ) : (
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          className="h-6 px-2 text-[11px]"
                                          disabled={isCheckingMon}
                                          onClick={() => void checkSingleMonitor(firstMon.id)}
                                        >
                                          {isCheckingMon ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <RefreshCw className="h-3 w-3" />
                                          )}
                                          Check
                                        </Button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Nested VMs under this Jump Host */}
                    {childVms.length > 0 && (() => {
                      const isVmsCollapsed = Boolean(collapsedHosts[host.id]);
                      return (
                      <div className="space-y-2.5 border-l-2 border-primary/30 pl-4 ml-2 pt-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleHostVms(host.id)}
                            aria-expanded={!isVmsCollapsed}
                            className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          >
                            {isVmsCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{lang === 'vi' ? 'Máy ảo (VM)' : 'Virtual Machines'} ({childVms.length})</span>
                            <span className="ml-1 font-normal normal-case text-[10px] text-muted-foreground/80">
                              · {isVmsCollapsed ? (lang === 'vi' ? 'Hiện' : 'Show') : (lang === 'vi' ? 'Ẩn' : 'Hide')}
                            </span>
                          </button>
                          {isVmsCollapsed && (
                            <div className="flex flex-wrap items-center gap-1">
                              {childVms.map((vm) => (
                                <Badge key={vm.id} variant={activeEnvId === vm.id ? 'success' : 'outline'} className="font-mono text-[10px]">
                                  {vm.name}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        {!isVmsCollapsed && (
                        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                          {childVms.map((vm) => {
                            const isVmActive = activeEnvId === vm.id;
                            const vmTest = testResults[vm.id];
                            const vmSummary = envSummaries[vm.id];
                            const vmMonitors = monitorsByEnvId.get(vm.id) ?? [];
                            const isCheckingVm = checkingEnvId === vm.id;

                            const statusDotClass = vmTest
                              ? vmTest.reachable
                                ? 'bg-emerald-500'
                                : 'bg-rose-500'
                              : 'bg-muted-foreground/40';

                            return (
                              <div
                                key={vm.id}
                                className={cn(
                                  'flex flex-col justify-between rounded-lg border border-border bg-surface-elevated/50 p-3.5 space-y-3 transition-colors',
                                  isVmActive && 'border-primary/70 bg-accent/20 shadow-sm',
                                )}
                              >
                                {/* VM Header */}
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={cn('h-2.5 w-2.5 rounded-full shrink-0', statusDotClass)}
                                        title={vmTest ? (vmTest.reachable ? 'Online' : 'Offline') : 'Not checked yet'}
                                      />
                                      <span className="font-mono text-sm font-semibold text-foreground">
                                        {vm.name}
                                      </span>
                                      {isVmActive && <Badge variant="success">Active</Badge>}
                                      <Badge variant="outline" className="text-[10px]">VM</Badge>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground pl-4">
                                      <span>{vm.username}@{vm.host}:{vm.port ?? 22}</span>
                                      {vmTest && vmTest.reachable && (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          · {vmTest.osName ?? 'Linux'} · {vmTest.latencyMs}ms
                                        </span>
                                      )}
                                      {vmTest && !vmTest.reachable && (
                                        <span className="text-destructive">· Unreachable</span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled={isCheckingVm}
                                      onClick={() => void handleCheckEnvStatusAndBuilds(vm)}
                                      title="Check VM connectivity, services, and latest Jenkins build"
                                    >
                                      {isCheckingVm ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                      ) : (
                                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                      )}
                                      Check
                                    </Button>
                                    {!isVmActive && (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleSwitch(vm)}
                                      >
                                        Switch
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                {/* Pinned Services & Health Check */}
                                {(vm.pinnedServices?.length > 0 || vm.healthCheckUrl || vmSummary) && (
                                  <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border/70 bg-background/50 px-2.5 py-2">
                                    {vmSummary ? (
                                      <>
                                        {vmSummary.pinnedServices.map((svc) => (
                                          <Badge
                                            key={svc.unit}
                                            variant={svc.activeState === 'active' ? 'success' : 'destructive'}
                                            className="font-mono text-[10px]"
                                          >
                                            {svc.unit}: {svc.activeState}
                                          </Badge>
                                        ))}
                                        {vmSummary.healthChecked && (
                                          <Badge
                                            variant={vmSummary.healthHealthy ? 'success' : 'destructive'}
                                            className="font-mono text-[10px]"
                                          >
                                            <Activity className="h-2.5 w-2.5 mr-1" />
                                            HTTP {vmSummary.healthStatusCode ?? 'ERR'} · {vmSummary.healthLatencyMs}ms
                                          </Badge>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        {vm.pinnedServices?.map((svc) => (
                                          <Badge key={svc} variant="muted" className="font-mono text-[10px]">
                                            <Pin className="h-2.5 w-2.5 mr-1" />
                                            {svc}
                                          </Badge>
                                        ))}
                                        {vm.healthCheckUrl && (
                                          <Badge variant="outline" className="font-mono text-[10px]">
                                            <Activity className="h-2.5 w-2.5 mr-1" />
                                            {vm.healthCheckUrl}
                                          </Badge>
                                        )}
                                      </>
                                    )}
                                  </div>
                                )}

                                {/* Latest Build Status Section */}
                                <div className="rounded-md border border-border/80 bg-background/70 p-2.5 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                                      <Hammer className="h-3 w-3" />
                                      {lang === 'vi' ? 'Trạng thái Build gần nhất' : 'Latest Build Status'}
                                    </span>
                                    {vmMonitors.length === 0 && (
                                      <button
                                        type="button"
                                        onClick={() => handleSwitch(vm, '/cicd')}
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                                      >
                                        {lang === 'vi' ? 'Gắn Jenkins Monitor' : 'Link Jenkins Monitor'}
                                        <ExternalLink className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>

                                  {vmMonitors.length === 0 ? (
                                    <p className="text-[11px] text-muted-foreground">
                                      {lang === 'vi'
                                        ? 'Chưa gắn Deploy Monitor cho VM này. Vào CI/CD để liên kết Jenkins job với VM.'
                                        : 'No Deploy Monitor linked to this VM. Go to CI/CD to link a Jenkins job.'}
                                    </p>
                                  ) : (
                                    <div className="space-y-2">
                                      {vmMonitors.map((m) => {
                                        const st = monitorStatuses[m.id];
                                        const isCheckingMon = Boolean(checkingMonitorIds[m.id]);
                                        return (
                                          <div
                                            key={m.id}
                                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/60 bg-surface-elevated/40 px-2.5 py-1.5 text-[11px]"
                                          >
                                            <div className="min-w-0 space-y-0.5">
                                              <div className="flex flex-wrap items-center gap-1.5">
                                                <GitBranch className="h-3 w-3 text-muted-foreground shrink-0" />
                                                <span className="font-mono font-medium text-foreground">{m.jobName}</span>
                                                {st && st.lastBuildNumber != null && (
                                                  <Badge variant={buildResultVariant(st)} className="text-[10px]">
                                                    #{st.lastBuildNumber}{' '}
                                                    {st.lastBuildBuilding
                                                      ? 'BUILDING'
                                                      : (st.lastBuildResult ?? 'UNKNOWN')}
                                                  </Badge>
                                                )}
                                                {st && st.serviceChecked && (
                                                  <Badge
                                                    variant={st.serviceActiveState === 'active' ? 'success' : 'destructive'}
                                                    className="text-[10px]"
                                                  >
                                                    {st.serviceUnit}: {st.serviceActiveState}
                                                  </Badge>
                                                )}
                                              </div>
                                              {st ? (
                                                <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground pl-4">
                                                  <span className="inline-flex items-center gap-1">
                                                    <Clock className="h-2.5 w-2.5" />
                                                    {formatRelativeTime(st.lastBuildTimestamp)}
                                                  </span>
                                                  <span>· Duration: {formatDurationMs(st.lastBuildDurationMs)}</span>
                                                  {st.healthChecked && (
                                                    <span>
                                                      · Health: {st.healthHealthy ? `OK (${st.healthStatusCode})` : `FAIL (${st.healthStatusCode ?? 'ERR'})`}
                                                    </span>
                                                  )}
                                                </div>
                                              ) : (
                                                <p className="text-[10px] text-muted-foreground pl-4">
                                                  {lang === 'vi'
                                                    ? `Monitor: ${m.name} · Bấm Kiểm tra Build để xem build gần nhất`
                                                    : `Monitor: ${m.name} · Click Check Build to view latest build`}
                                                </p>
                                              )}
                                            </div>
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              className="h-6 px-2 text-[11px]"
                                              disabled={isCheckingMon}
                                              onClick={() => void checkSingleMonitor(m.id)}
                                            >
                                              {isCheckingMon ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                              ) : (
                                                <RefreshCw className="h-3 w-3" />
                                              )}
                                              {lang === 'vi' ? 'Kiểm tra Build' : 'Check Build'}
                                            </Button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>

                                {/* Footer Actions */}
                                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/60">
                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 px-2 text-xs"
                                      onClick={() => handleSwitch(vm, '/')}
                                    >
                                      <Activity className="h-3.5 w-3.5 mr-1" />
                                      {lang === 'vi' ? 'Tổng quan' : 'Overview'}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-7 px-2 text-xs"
                                      onClick={() => handleSwitch(vm, '/services')}
                                    >
                                      <Cpu className="h-3.5 w-3.5 mr-1" />
                                      {t('servers.servicesLogs')}
                                    </Button>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => {
                                        setEditingServer(vm);
                                        setModalOpen(true);
                                      }}
                                      aria-label={`Edit ${vm.name}`}
                                      title="Edit VM"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      className="text-destructive hover:text-destructive"
                                      onClick={() => setDeleteTarget(vm)}
                                      aria-label={`Delete ${vm.name}`}
                                      title="Delete VM"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        )}
                      </div>
                      );
                    })()}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Server Modal */}
      <ServerFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        editingServer={editingServer}
        onSaved={async () => {
          await refreshEnvironments();
        }}
      />

      {/* Delete Server Confirmation Dialog */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete server "${deleteTarget?.name ?? ''}"?`}
        description={`This permanently removes "${deleteTarget?.name ?? ''}" (${deleteTarget?.username ?? ''}@${deleteTarget?.host ?? ''}:${deleteTarget?.port ?? 22}) and its encrypted SSH credentials from the local database.`}
        confirmLabel="Delete Server"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
