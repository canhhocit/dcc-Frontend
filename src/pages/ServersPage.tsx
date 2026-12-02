import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Check,
  CheckCircle2,
  CornerDownRight,
  Cpu,
  Fingerprint,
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
  DiscoveredVmDto,
  EnvironmentDto,
  EnvironmentTestResultDto,
  SshAuthType,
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
  const { t } = useLanguage();

  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingServer, setEditingServer] = React.useState<EnvironmentDto | null>(null);

  const [deleteTarget, setDeleteTarget] = React.useState<EnvironmentDto | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [testResults, setTestResults] = React.useState<Record<string, EnvironmentTestResultDto>>({});

  // Auto-discovered VMs per host ID
  const [discoveringId, setDiscoveringId] = React.useState<string | null>(null);
  const [discoveredByHost, setDiscoveredByHost] = React.useState<Record<string, DiscoveredVmDto[]>>({});
  const [vmIpOverrides, setVmIpOverrides] = React.useState<Record<string, string>>({});
  const [importingVmKey, setImportingVmKey] = React.useState<string | null>(null);

  const handleRefresh = React.useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      await refreshEnvironments();
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Failed to load environments',
        code: err instanceof ApiClientError ? err.code : undefined,
      });
    } finally {
      setRefreshing(false);
    }
  }, [refreshEnvironments]);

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

  const renderServerActions = (server: EnvironmentDto, allowDiscover: boolean) => {
    const isActive = activeEnvId === server.id;
    const isTesting = testingId === server.id;
    const isDiscovering = discoveringId === server.id;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {isActive ? (
          <Button variant="outline" size="sm" disabled>
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            Active
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSwitch(server)}
            aria-label={`Switch to ${server.name}`}
          >
            Switch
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
          Remote SSH Hosts & VMs ({remoteServers.length})
        </h2>

        {remoteServers.length === 0 ? (
          <EmptyState
            icon={<Server className="h-4 w-4" />}
            title="No remote SSH servers configured"
            description="Add an Ubuntu or Linux server with a public IP and SSH credentials to monitor host metrics, discover internal VMs, and stream live logs."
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

                    {/* Nested VMs under this Jump Host */}
                    {childVms.length > 0 && (
                      <div className="space-y-2 border-l-2 border-border pl-4 ml-2 pt-1">
                        {childVms.map((vm) => {
                          const isVmActive = activeEnvId === vm.id;
                          const vmTest = testResults[vm.id];
                          return (
                            <div
                              key={vm.id}
                              className={cn(
                                'rounded-md border border-border bg-surface-elevated/40 p-3 space-y-2',
                                isVmActive && 'border-primary/60 bg-accent/20',
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground" />
                                    <span className="font-mono text-xs font-semibold text-foreground">
                                      {vm.name}
                                    </span>
                                    {isVmActive && <Badge variant="success">Active</Badge>}
                                    <span className="font-mono text-[11px] text-muted-foreground">
                                      {vm.username}@{vm.host}:{vm.port ?? 22}
                                    </span>
                                  </div>
                                  {vm.pinnedServices?.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5 pl-5">
                                      {vm.pinnedServices.map((svc) => (
                                        <Badge key={svc} variant="muted" className="font-mono text-[10px]">
                                          <Pin className="h-2.5 w-2.5 mr-1" />
                                          {svc}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                {renderServerActions(vm, false)}
                              </div>
                              {vmTest && (
                                <div className="flex items-center justify-between text-[11px] pl-5 text-muted-foreground">
                                  <span>{vmTest.reachable ? `${vmTest.osName ?? 'Linux'} (${vmTest.latencyMs} ms)` : vmTest.message}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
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
