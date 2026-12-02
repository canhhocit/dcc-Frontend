import * as React from 'react';
import {
  CheckCircle2,
  GitMerge,
  Loader2,
  PlugZap,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useToast } from '@/contexts/ToastContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type {
  ArgoCdApplicationDto,
  ArgoCdAuthType,
  ArgoCdConnectionDto,
  ArgoCdTestResultDto,
} from '@/types/api';

function syncVariant(status: string): 'success' | 'warning' | 'destructive' | 'muted' {
  switch (status.toLowerCase()) {
    case 'synced':
      return 'success';
    case 'outofsync':
      return 'warning';
    case 'unknown':
      return 'destructive';
    default:
      return 'muted';
  }
}

function healthVariant(status: string): 'success' | 'warning' | 'destructive' | 'info' | 'muted' {
  switch (status.toLowerCase()) {
    case 'healthy':
      return 'success';
    case 'progressing':
      return 'info';
    case 'degraded':
    case 'missing':
      return 'destructive';
    case 'suspended':
      return 'warning';
    default:
      return 'muted';
  }
}

export function ArgoCdPage() {
  const { pushToast } = useToast();

  const [connections, setConnections] = React.useState<ArgoCdConnectionDto[]>([]);
  const [selectedConnId, setSelectedConnId] = React.useState('');
  const [apps, setApps] = React.useState<ArgoCdApplicationDto[]>([]);
  const [loadingApps, setLoadingApps] = React.useState(false);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [baseUrl, setBaseUrl] = React.useState('');
  const [authType, setAuthType] = React.useState<ArgoCdAuthType>('PASSWORD');
  const [token, setToken] = React.useState('');
  const [username, setUsername] = React.useState('admin');
  const [password, setPassword] = React.useState('');
  const [insecureTls, setInsecureTls] = React.useState(true);
  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<ArgoCdTestResultDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [syncTarget, setSyncTarget] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<ArgoCdConnectionDto | null>(null);

  const loadConnections = React.useCallback(async () => {
    try {
      const list = await apiClient.getArgoCdConnections();
      setConnections(list);
      if (list.length > 0 && !list.some((c) => c.id === selectedConnId)) {
        setSelectedConnId(list[0].id);
      }
    } catch (err) {
      pushToast({
        title: 'Failed to load ArgoCD connections',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  }, [pushToast, selectedConnId]);

  React.useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  const loadApps = React.useCallback(
    async (connId: string) => {
      if (!connId) {
        setApps([]);
        return;
      }
      setLoadingApps(true);
      try {
        const list = await apiClient.getArgoCdApplications(connId);
        setApps(list);
      } catch (err) {
        pushToast({
          title: 'Failed to load ArgoCD applications',
          description: err instanceof Error ? err.message : 'Unknown error',
          variant: 'error',
        });
      } finally {
        setLoadingApps(false);
      }
    },
    [pushToast],
  );

  React.useEffect(() => {
    if (selectedConnId) {
      void loadApps(selectedConnId);
    }
  }, [selectedConnId, loadApps]);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiClient.testArgoCdConnection({
        baseUrl: baseUrl.trim(),
        authType,
        token: authType === 'TOKEN' ? token.trim() : undefined,
        username: authType === 'PASSWORD' ? username.trim() : undefined,
        password: authType === 'PASSWORD' ? password : undefined,
        insecureTls,
      });
      setTestResult(res);
    } catch (err) {
      setTestResult({
        reachable: false,
        version: null,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Test failed',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await apiClient.createArgoCdConnection({
        name: name.trim(),
        baseUrl: baseUrl.trim(),
        authType,
        token: authType === 'TOKEN' ? token.trim() : undefined,
        username: authType === 'PASSWORD' ? username.trim() : undefined,
        password: authType === 'PASSWORD' ? password : undefined,
        insecureTls,
      });
      pushToast({ title: `Added ArgoCD "${created.name}"`, variant: 'success' });
      setModalOpen(false);
      setName('');
      setBaseUrl('');
      setToken('');
      setUsername('admin');
      setPassword('');
      setTestResult(null);
      setSelectedConnId(created.id);
      await loadConnections();
    } catch (err) {
      pushToast({
        title: 'Failed to save ArgoCD connection',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncConfirm = async () => {
    if (!syncTarget || !selectedConnId) return;
    setSyncing(true);
    try {
      const res = await apiClient.syncArgoCdApplication(selectedConnId, syncTarget);
      pushToast({ title: res.message, variant: 'success' });
      setSyncTarget(null);
      await loadApps(selectedConnId);
    } catch (err) {
      pushToast({
        title: 'ArgoCD sync failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Connect ArgoCD servers (for Dev/Kubernetes clusters), inspect application sync & health status, and trigger GitOps sync.
        </p>
        <div className="flex items-center gap-2">
          {connections.length > 0 && (
            <>
              <select
                value={selectedConnId}
                onChange={(e) => setSelectedConnId(e.target.value)}
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs"
              >
                {connections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.baseUrl})
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                size="sm"
                disabled={loadingApps || !selectedConnId}
                onClick={() => void loadApps(selectedConnId)}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', loadingApps && 'animate-spin')} />
                Refresh
              </Button>
              {selectedConnId && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive"
                  onClick={() => {
                    const target = connections.find((c) => c.id === selectedConnId);
                    if (target) setDeleteTarget(target);
                  }}
                  title="Delete ArgoCD connection"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </>
          )}
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add ArgoCD
          </Button>
        </div>
      </div>

      {connections.length === 0 ? (
        <EmptyState
          icon={<GitMerge className="h-4 w-4" />}
          title="No ArgoCD servers connected"
          description="Add your ArgoCD URL and API token to monitor Kubernetes application sync status and trigger GitOps sync."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add ArgoCD
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Application</th>
                  <th className="px-4 py-2.5">Namespace / Project</th>
                  <th className="px-4 py-2.5">Revision</th>
                  <th className="px-4 py-2.5">Sync</th>
                  <th className="px-4 py-2.5">Health</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {apps.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                      {loadingApps ? 'Loading ArgoCD applications...' : 'No applications returned.'}
                    </td>
                  </tr>
                ) : (
                  apps.map((app) => (
                    <tr key={app.name} className="hover:bg-accent/30">
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-foreground">{app.name}</div>
                        <div className="font-mono text-[10px] text-muted-foreground truncate max-w-[260px]">
                          {app.path || app.repoUrl}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                        {app.namespace || 'default'} ({app.project})
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                        {app.currentRevision ? app.currentRevision.slice(0, 7) : app.targetRevision}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={syncVariant(app.syncStatus)}>{app.syncStatus}</Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={healthVariant(app.healthStatus)}>{app.healthStatus}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button size="sm" variant="outline" onClick={() => setSyncTarget(app.name)}>
                          <RefreshCw className="h-3.5 w-3.5" />
                          Sync
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add ArgoCD Server</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Connection Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ArgoCD Dev (.46)" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">ArgoCD Base URL</label>
              <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://argocd.example.com" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Authentication</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthType('PASSWORD');
                    setTestResult(null);
                  }}
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                    authType === 'PASSWORD'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  Username & Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthType('TOKEN');
                    setTestResult(null);
                  }}
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                    authType === 'TOKEN'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  API Bearer Token
                </button>
              </div>
            </div>
            {authType === 'PASSWORD' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Username</label>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Password</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="ArgoCD password"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium">API Bearer Token</label>
                <Input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="eyJhbGciOi..."
                  required
                />
              </div>
            )}
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <span className="text-xs">Allow self-signed TLS certificate</span>
              <Switch checked={insecureTls} onCheckedChange={setInsecureTls} />
            </div>
            {testResult && (
              <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs">
                {testResult.reachable ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" disabled={testing} onClick={() => void handleTest()}>
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />}
                Test Connection
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                Save ArgoCD
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={syncTarget !== null}
        onOpenChange={(open) => { if (!open) setSyncTarget(null); }}
        title={`Sync ArgoCD application "${syncTarget ?? ''}"?`}
        description="This triggers an ArgoCD GitOps sync and records an audit entry."
        confirmLabel="Sync Application"
        loading={syncing}
        onConfirm={handleSyncConfirm}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title={`Remove ArgoCD "${deleteTarget?.name ?? ''}"?`}
        description="Removes the saved ArgoCD server and encrypted token from DCC."
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={async () => {
          if (!deleteTarget) return;
          await apiClient.deleteArgoCdConnection(deleteTarget.id);
          setDeleteTarget(null);
          await loadConnections();
        }}
      />
    </div>
  );
}
