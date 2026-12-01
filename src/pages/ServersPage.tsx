import * as React from 'react';
import {
  Check,
  CheckCircle2,
  Fingerprint,
  Loader2,
  Monitor,
  Pencil,
  PlugZap,
  Plus,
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
import { useToast } from '@/contexts/ToastContext';
import { ServerFormModal } from '@/components/servers/ServerFormModal';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { cn } from '@/lib/utils';
import type { EnvironmentDto, EnvironmentTestResultDto, SshAuthType } from '@/types/api';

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
  const {
    environments,
    activeEnvId,
    setActiveEnvId,
    refreshEnvironments,
    loading: envLoading,
  } = useEnvironment();
  const { pushToast } = useToast();

  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  // Add / Edit modal
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingServer, setEditingServer] = React.useState<EnvironmentDto | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = React.useState<EnvironmentDto | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  // Inline test connection state per server ID
  const [testingId, setTestingId] = React.useState<string | null>(null);
  const [testResults, setTestResults] = React.useState<Record<string, EnvironmentTestResultDto>>(
    {},
  );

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

  const handleSwitch = (env: EnvironmentDto) => {
    if (env.id === activeEnvId) return;
    setActiveEnvId(env.id);
    pushToast({
      title: `Switched environment to ${env.name}`,
      description:
        env.type === 'LOCAL'
          ? 'Monitoring local workstation'
          : `${env.username ?? 'ssh'}@${env.host}:${env.port ?? 22}`,
      variant: 'default',
    });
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
      pushToast({
        title: `Test failed for ${env.name}`,
        description: msg,
        variant: 'error',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await apiClient.deleteEnvironment(deleteTarget.id);
      pushToast({
        title: `Removed "${deleteTarget.name}"`,
        description: res.message,
        variant: 'success',
      });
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

  if (envLoading && environments.length === 0) {
    return (
      <Card className="p-4 space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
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

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">
            Manage local and remote Ubuntu/Linux SSH targets. Switching the active target updates
            Overview, Containers, Images, and Logs in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            Refresh
          </Button>
        </div>
      </div>

      {/* Built-in Local Machine Card */}
      {localEnv && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Local Workstation
            </CardTitle>
            <Badge variant="muted">Built-in</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-foreground">{localEnv.name}</p>
                {activeEnvId === localEnv.id && <Badge variant="success">Active</Badge>}
                <Badge variant={localEnv.dockerEnabled ? 'info' : 'muted'}>
                  Docker: {localEnv.dockerEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                {localEnv.host} · Direct OSHI telemetry & local Docker CLI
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

      {/* Remote SSH Servers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Server className="h-3.5 w-3.5" aria-hidden="true" />
            Remote SSH Servers ({remoteServers.length})
          </h2>
        </div>

        {remoteServers.length === 0 ? (
          <EmptyState
            icon={<Server className="h-4 w-4" />}
            title="No remote SSH servers configured"
            description="Add an Ubuntu or Linux server with a public IP and SSH credentials to monitor host metrics and manage remote Docker workloads."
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
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">Server</th>
                    <th className="px-4 py-2.5">Endpoint</th>
                    <th className="px-4 py-2.5">Auth</th>
                    <th className="px-4 py-2.5">Host Fingerprint</th>
                    <th className="px-4 py-2.5">Docker</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {remoteServers.map((server) => {
                    const isActive = activeEnvId === server.id;
                    const isTesting = testingId === server.id;
                    const testResult = testResults[server.id];
                    return (
                      <React.Fragment key={server.id}>
                        <tr className="hover:bg-accent/30">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-foreground">{server.name}</span>
                              {isActive && <Badge variant="success">Active</Badge>}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                            {server.username}@{server.host}:{server.port ?? 22}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="outline">{AUTH_LABELS[server.authType]}</Badge>
                          </td>
                          <td
                            className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground"
                            title={server.hostFingerprint ?? 'No host fingerprint pinned yet'}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Fingerprint className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{truncateFingerprint(server.hostFingerprint)}</span>
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant={server.dockerEnabled ? 'info' : 'muted'}>
                              {server.dockerEnabled ? 'Enabled' : 'Disabled'}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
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
                                title="Edit server"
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
                          </td>
                        </tr>

                        {testResult && (
                          <tr className="bg-surface-elevated/30">
                            <td colSpan={6} className="px-4 py-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-2">
                                  {testResult.reachable ? (
                                    <CheckCircle2
                                      className="h-3.5 w-3.5 text-emerald-500"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <XCircle
                                      className="h-3.5 w-3.5 text-destructive"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span
                                    className={cn(
                                      'font-medium',
                                      testResult.reachable
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-destructive',
                                    )}
                                  >
                                    {testResult.reachable ? 'Reachable' : 'Unreachable'}
                                  </span>
                                  <span className="text-muted-foreground">·</span>
                                  <span className="text-muted-foreground">
                                    {testResult.reachable
                                      ? [
                                          testResult.osName,
                                          testResult.kernel,
                                          testResult.dockerAvailable
                                            ? `Docker ${testResult.dockerVersion ?? 'available'}`
                                            : 'Docker unavailable',
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')
                                      : testResult.message}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                                  {testResult.hostFingerprint && (
                                    <span>{truncateFingerprint(testResult.hostFingerprint)}</span>
                                  )}
                                  {testResult.latencyMs > 0 && (
                                    <Badge variant="muted" className="font-mono tabular-nums">
                                      {testResult.latencyMs} ms
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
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
