import * as React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  Database,
  Eye,
  EyeOff,
  Layers3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Server,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLanguage, type TranslationKey } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';
import type {
  CloudConnectionDto,
  CloudConnectionTestResultDto,
  CloudConnectionUpsertRequest,
  CloudLayer,
  CloudProvider,
  CloudResourceDto,
} from '@/types/api';

type LayerFilter = 'ALL' | CloudLayer;
type StatusFilter = 'ALL' | 'HEALTHY' | 'BUILDING' | 'FAILED';
type ConfirmAction =
  | { kind: 'delete'; connection: CloudConnectionDto }
  | { kind: 'redeploy'; resource: CloudResourceDto }
  | null;

const PROVIDERS: CloudProvider[] = ['VERCEL', 'RENDER', 'NEON', 'SUPABASE'];
const LAYERS: CloudLayer[] = ['FE', 'BE', 'DB'];
const DEFAULT_URLS: Record<CloudProvider, string> = {
  VERCEL: 'https://api.vercel.com',
  RENDER: 'https://api.render.com',
  NEON: 'https://console.neon.tech',
  SUPABASE: 'https://api.supabase.com',
};
const DEFAULT_LAYERS: Record<CloudProvider, CloudLayer> = {
  VERCEL: 'FE',
  RENDER: 'BE',
  NEON: 'DB',
  SUPABASE: 'DB',
};
const PROVIDER_HELP: Record<CloudProvider, TranslationKey> = {
  VERCEL: 'cloud.tokenHelpVercel',
  RENDER: 'cloud.tokenHelpRender',
  NEON: 'cloud.tokenHelpNeon',
  SUPABASE: 'cloud.tokenHelpSupabase',
};
const TOKEN_PORTAL_URLS: Record<CloudProvider, string> = {
  VERCEL: 'https://vercel.com/account/tokens',
  RENDER: 'https://dashboard.render.com/u/settings#api-keys',
  NEON: 'https://console.neon.tech/app/settings/api-keys',
  SUPABASE: 'https://supabase.com/dashboard/account/tokens',
};

function statusKind(status: string): 'healthy' | 'building' | 'failed' | 'muted' {
  const normalized = status.toUpperCase().replace(/[\s-]/g, '_');
  if (['READY', 'LIVE', 'ACTIVE', 'ACTIVE_HEALTHY', 'HEALTHY', 'RUNNING', 'SUCCEEDED'].includes(normalized)) {
    return 'healthy';
  }
  if (['BUILDING', 'DEPLOYING', 'DEPLOY_IN_PROGRESS', 'QUEUED', 'PROVISIONING', 'RESTORING'].includes(normalized)) {
    return 'building';
  }
  if (['ERROR', 'FAILED', 'BUILD_FAILED', 'OFFLINE', 'DEGRADED', 'CRASHED', 'INACTIVE'].includes(normalized)) {
    return 'failed';
  }
  return 'muted';
}

function statusVariant(status: string): 'success' | 'warning' | 'destructive' | 'muted' {
  const kind = statusKind(status);
  if (kind === 'healthy') return 'success';
  if (kind === 'building') return 'warning';
  if (kind === 'failed') return 'destructive';
  return 'muted';
}

function safeExternalUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function displayTime(value: string | null, language: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function hasActiveDeployment(resources: CloudResourceDto[]): boolean {
  return resources.some((resource) =>
    ['BUILDING', 'DEPLOYING', 'DEPLOY_IN_PROGRESS'].includes(
      resource.status.toUpperCase().replace(/[\s-]/g, '_'),
    ),
  );
}

export function CloudAppsPage() {
  const { t, lang } = useLanguage();
  const { pushToast } = useToast();
  const [connections, setConnections] = React.useState<CloudConnectionDto[]>([]);
  const [resources, setResources] = React.useState<CloudResourceDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [layerFilter, setLayerFilter] = React.useState<LayerFilter>('ALL');
  const [providerFilter, setProviderFilter] = React.useState<CloudProvider | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('ALL');
  const [search, setSearch] = React.useState('');
  const [autoRefresh, setAutoRefresh] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CloudConnectionDto | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [showToken, setShowToken] = React.useState(false);
  const [testResult, setTestResult] = React.useState<CloudConnectionTestResultDto | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<ConfirmAction>(null);
  const [confirmLoading, setConfirmLoading] = React.useState(false);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<CloudConnectionUpsertRequest>({
    name: '',
    provider: 'VERCEL',
    layer: 'FE',
    baseUrl: DEFAULT_URLS.VERCEL,
    projectRef: '',
    apiToken: '',
    healthCheckUrl: '',
  });
  const refreshInFlight = React.useRef(false);

  const refreshAll = React.useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    setLoading(true);
    try {
      const [nextConnections, nextResources] = await Promise.all([
        apiClient.getCloudConnections(),
        apiClient.getCloudResources(),
      ]);
      setConnections(nextConnections);
      setResources(nextResources);
    } catch (error) {
      pushToast({
        title: t('cloud.resourceLoadFailed'),
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      refreshInFlight.current = false;
      setLoading(false);
    }
  }, [pushToast, t]);

  React.useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  React.useEffect(() => {
    if (!autoRefresh || !hasActiveDeployment(resources)) return undefined;
    const timer = window.setInterval(() => void refreshAll(), 30_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, refreshAll, resources]);

  const visibleResources = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return resources.filter((resource) => {
      const matchesLayer = layerFilter === 'ALL' || resource.layer === layerFilter;
      const matchesProvider = providerFilter === 'ALL' || resource.provider === providerFilter;
      const kind = statusKind(resource.status);
      const matchesStatus = statusFilter === 'ALL'
        || (statusFilter === 'HEALTHY' && kind === 'healthy')
        || (statusFilter === 'BUILDING' && kind === 'building')
        || (statusFilter === 'FAILED' && kind === 'failed');
      const matchesSearch = !query || [
        resource.name,
        resource.connectionName,
        resource.provider,
        resource.branch ?? '',
        resource.region ?? '',
      ].some((value) => value.toLowerCase().includes(query));
      return matchesLayer && matchesProvider && matchesStatus && matchesSearch;
    });
  }, [layerFilter, providerFilter, resources, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      provider: 'VERCEL',
      layer: 'FE',
      baseUrl: DEFAULT_URLS.VERCEL,
      projectRef: '',
      apiToken: '',
      healthCheckUrl: '',
    });
    setTestResult(null);
    setShowToken(false);
    setModalOpen(true);
  };

  const openEdit = (connection: CloudConnectionDto) => {
    setEditing(connection);
    setForm({
      name: connection.name,
      provider: connection.provider,
      layer: connection.layer,
      baseUrl: connection.baseUrl,
      projectRef: connection.projectRef ?? '',
      apiToken: '',
      healthCheckUrl: connection.healthCheckUrl ?? '',
    });
    setTestResult(null);
    setShowToken(false);
    setModalOpen(true);
  };

  const updateForm = <K extends keyof CloudConnectionUpsertRequest>(
    key: K,
    value: CloudConnectionUpsertRequest[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const selectProvider = (provider: CloudProvider) => {
    setForm((current) => ({
      ...current,
      provider,
      layer: DEFAULT_LAYERS[provider],
      baseUrl: DEFAULT_URLS[provider],
      projectRef: provider === 'VERCEL' || provider === 'SUPABASE' ? current.projectRef : '',
    }));
    setTestResult(null);
  };

  const testForm = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiClient.testCloudConnection({
        ...form,
        connectionId: editing?.id,
      });
      setTestResult(result);
      pushToast({
        title: result.reachable ? t('cloud.testPassed') : t('cloud.testFailed'),
        description: `${result.message} · ${result.latencyMs} ms`,
        variant: result.reachable ? 'success' : 'error',
      });
    } catch (error) {
      setTestResult({
        reachable: false,
        latencyMs: 0,
        message: error instanceof Error ? error.message : 'Test failed',
      });
    } finally {
      setTesting(false);
    }
  };

  const saveConnection = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        baseUrl: form.baseUrl.trim(),
        projectRef: form.projectRef?.trim() || undefined,
        apiToken: form.apiToken?.trim() || undefined,
        healthCheckUrl: form.healthCheckUrl?.trim() || undefined,
      };
      if (editing) {
        await apiClient.updateCloudConnection(editing.id, payload);
      } else {
        await apiClient.createCloudConnection(payload);
      }
      pushToast({ title: t('cloud.connectionSaved'), variant: 'success' });
      setModalOpen(false);
      await refreshAll();
    } catch (error) {
      pushToast({
        title: t('cloud.saveFailed'),
        description: error instanceof Error ? error.message : 'Save failed',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const confirmOperation = async () => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      if (confirmAction.kind === 'delete') {
        await apiClient.deleteCloudConnection(confirmAction.connection.id);
        pushToast({ title: t('cloud.connectionDeleted'), variant: 'success' });
      } else {
        const result = await apiClient.redeployCloudResource(
          confirmAction.resource.connectionId,
          confirmAction.resource.id,
        );
        pushToast({ title: result.message || t('cloud.redeployStarted'), variant: 'success' });
      }
      setConfirmAction(null);
      await refreshAll();
    } catch (error) {
      pushToast({
        title: t('cloud.actionFailed'),
        description: error instanceof Error ? error.message : 'Action failed',
        variant: 'error',
      });
    } finally {
      setConfirmLoading(false);
    }
  };

  const testSavedConnection = async (connection: CloudConnectionDto) => {
    setActionLoading(`${connection.id}:test`);
    try {
      const result = await apiClient.testCloudConnection({ connectionId: connection.id });
      pushToast({
        title: result.reachable ? t('cloud.testPassed') : t('cloud.testFailed'),
        description: `${connection.name}: ${result.message}`,
        variant: result.reachable ? 'success' : 'error',
      });
    } catch (error) {
      pushToast({
        title: t('cloud.testFailed'),
        description: error instanceof Error ? error.message : 'Test failed',
        variant: 'error',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const checkHealth = async (connection: CloudConnectionDto) => {
    setActionLoading(`${connection.id}:health`);
    try {
      const result = await apiClient.checkCloudHealth(connection.id);
      pushToast({
        title: result.reachable ? t('cloud.healthPassed') : t('cloud.testFailed'),
        description: `${result.message} · ${result.latencyMs} ms`,
        variant: result.reachable ? 'success' : 'error',
      });
    } catch (error) {
      pushToast({
        title: t('cloud.testFailed'),
        description: error instanceof Error ? error.message : 'Health check failed',
        variant: 'error',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const summary = (layer: CloudLayer) => {
    const rows = resources.filter((resource) => resource.layer === layer);
    return {
      healthy: rows.filter((resource) => statusKind(resource.status) === 'healthy').length,
      building: rows.filter((resource) => statusKind(resource.status) === 'building').length,
      failed: rows.filter((resource) => statusKind(resource.status) === 'failed').length,
      connections: connections.filter((connection) => connection.layer === layer).length,
      resources: rows.length,
    };
  };

  const connectionFor = (id: string) => connections.find((connection) => connection.id === id);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">{t('cloud.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={autoRefresh ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((enabled) => !enabled)}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${autoRefresh && hasActiveDeployment(resources) ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('cloud.autoRefresh')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void refreshAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {t('cloud.refreshAll')}
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('cloud.addConnection')}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {LAYERS.map((layer) => {
          const Icon = layer === 'FE' ? Layers3 : layer === 'BE' ? Server : Database;
          const metrics = summary(layer);
          const layerName = t(layer === 'FE' ? 'cloud.fe' : layer === 'BE' ? 'cloud.be' : 'cloud.db');
          return (
            <Card key={layer} className={`transition-colors ${layerFilter === layer ? 'border-primary ring-1 ring-primary/30' : ''}`}>
              <CardContent className="p-0">
                <button
                  type="button"
                  className="w-full rounded-lg p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-pressed={layerFilter === layer}
                  aria-label={`${t('cloud.filterLayer')}: ${layer} · ${layerName}`}
                  onClick={() => setLayerFilter((selected) => selected === layer ? 'ALL' : layer)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-foreground">{layer} · {layerName}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {metrics.connections} {t('cloud.connections')} · {metrics.resources} {t('cloud.resources')}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">{layer}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
                    <Metric label={t('cloud.healthy')} value={metrics.healthy} tone="text-emerald-500" />
                    <Metric label={t('cloud.building')} value={metrics.building} tone="text-amber-500" />
                    <Metric label={t('cloud.failed')} value={metrics.failed} tone="text-red-500" />
                  </div>
                </button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-surface p-1" role="group" aria-label={t('cloud.filterLayer')}>
          {(['ALL', ...LAYERS] as LayerFilter[]).map((layer) => (
            <Button
              key={layer}
              size="sm"
              variant={layerFilter === layer ? 'secondary' : 'ghost'}
              aria-pressed={layerFilter === layer}
              onClick={() => setLayerFilter(layer)}
            >
              {layer === 'ALL' ? t('cloud.all') : `${layer} · ${t(layer === 'FE' ? 'cloud.fe' : layer === 'BE' ? 'cloud.be' : 'cloud.db')}`}
            </Button>
          ))}
        </div>
        <label className="relative w-full sm:max-w-xs">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('cloud.searchPlaceholder')}
            aria-label={t('common.search')}
            className="pl-8"
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('cloud.filterProvider')}>
          <span className="mr-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('cloud.provider')}:</span>
          {(['ALL', ...PROVIDERS] as const).map((provider) => (
            <Button
              key={provider}
              size="sm"
              variant={providerFilter === provider ? 'secondary' : 'ghost'}
              aria-pressed={providerFilter === provider}
              onClick={() => setProviderFilter(provider)}
            >
              {provider === 'ALL' ? t('cloud.all') : provider}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('cloud.filterStatus')}>
          <span className="mr-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{t('cloud.status')}:</span>
          {(['ALL', 'HEALTHY', 'BUILDING', 'FAILED'] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'secondary' : 'ghost'}
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
            >
              {t(status === 'ALL' ? 'cloud.all' : status === 'HEALTHY' ? 'cloud.healthy' : status === 'BUILDING' ? 'cloud.building' : 'cloud.failed')}
            </Button>
          ))}
        </div>
      </div>

      {connections.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-foreground">
                {t('cloud.connectionsTitle')} <span className="ml-1 font-mono text-muted-foreground">({connections.length})</span>
              </h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {connections.map((connection) => (
                <div key={connection.id} className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{connection.name}</p>
                    <p className="truncate font-mono text-[10px] text-muted-foreground">{connection.provider} · {connection.layer}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button size="sm" variant="ghost" disabled={actionLoading !== null} onClick={() => void testSavedConnection(connection)}>{t('common.test')}</Button>
                    {connection.healthCheckUrl && (
                      <Button size="sm" variant="ghost" disabled={actionLoading !== null} onClick={() => void checkHealth(connection)}>{t('cloud.healthCheck')}</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => openEdit(connection)}>{t('cloud.edit')}</Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-destructive"
                      aria-label={`${t('common.delete')} ${connection.name}`}
                      onClick={() => setConfirmAction({ kind: 'delete', connection })}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {loading && resources.length === 0 ? (
        <Card><CardContent className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t('status.checking')}...
        </CardContent></Card>
      ) : visibleResources.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Cloud className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {resources.length === 0 ? t('cloud.noResources') : t('cloud.noMatch')}
            </h2>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              {resources.length === 0 ? t('cloud.noResourcesDesc') : t('cloud.noMatch')}
            </p>
            {connections.length === 0 && (
              <Button className="mt-4" size="sm" onClick={openAdd}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> {t('cloud.addFirst')}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {visibleResources.map((resource) => {
            const connection = connectionFor(resource.connectionId);
            const externalUrl = safeExternalUrl(resource.url);
            const activeAction = actionLoading?.startsWith(`${connection?.id}:`) ?? false;
            return (
              <Card key={`${resource.connectionId}:${resource.id}`} className="min-w-0" data-testid="resource-card">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-primary">
                        {resource.layer === 'DB' ? <Database className="h-4 w-4" aria-hidden="true" /> : <Cloud className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="truncate text-sm font-semibold text-foreground">{resource.name}</h2>
                          <Badge variant="outline">{resource.provider}</Badge>
                          <Badge variant="muted">{resource.layer}</Badge>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">{resource.connectionName}</p>
                      </div>
                    </div>
                    <Badge variant={statusVariant(resource.status)} className="shrink-0">
                      <span className={`h-1.5 w-1.5 rounded-full ${
                        statusKind(resource.status) === 'healthy' ? 'bg-emerald-500' :
                          statusKind(resource.status) === 'building' ? 'bg-amber-500' :
                            statusKind(resource.status) === 'failed' ? 'bg-red-500' : 'bg-muted-foreground'
                      }`} aria-hidden="true" />
                      {resource.status || t('cloud.statusUnknown')}
                    </Badge>
                  </div>

                  <div className="mt-4 grid gap-2 text-[11px] sm:grid-cols-2">
                    {externalUrl && (
                      <a
                        href={externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-w-0 items-center gap-1 truncate text-primary hover:underline"
                      >
                        <span className="truncate">{externalUrl.replace(/^https?:\/\//, '')}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                    {resource.branch && <p className="truncate text-muted-foreground">{t('cloud.branch')}: <span className="text-foreground">{resource.branch}</span></p>}
                    {resource.commit && <p className="truncate font-mono text-muted-foreground">{t('cloud.commit')}: <span className="text-foreground">{resource.commit.slice(0, 8)}</span></p>}
                    {resource.region && <p className="truncate text-muted-foreground">{t('cloud.region')}: <span className="text-foreground">{resource.region}</span></p>}
                    {resource.details && <p className="truncate text-muted-foreground sm:col-span-2">{resource.details}</p>}
                    <p className="text-muted-foreground sm:col-span-2">{t('cloud.lastUpdated')}: <span className="text-foreground">{displayTime(resource.updatedAt, lang)}</span></p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                    {connection && (
                      <>
                        {connection.healthCheckUrl && (
                          <Button variant="outline" size="sm" disabled={activeAction} onClick={() => void checkHealth(connection)}>
                            {actionLoading === `${connection.id}:health` ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                            {t('cloud.healthCheck')}
                          </Button>
                        )}
                        {resource.redeployable && (
                          <Button size="sm" disabled={confirmLoading} onClick={() => setConfirmAction({ kind: 'redeploy', resource })}>
                            {t('cloud.redeploy')}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={(open) => !saving && setModalOpen(open)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? t('cloud.editTitle') : t('cloud.addTitle')}</DialogTitle>
            <DialogDescription>{t(PROVIDER_HELP[form.provider])}</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(event) => void saveConnection(event)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label={t('cloud.name')} htmlFor="cloud-name">
                <Input id="cloud-name" value={form.name} onChange={(event) => updateForm('name', event.target.value)} required maxLength={100} />
              </FormField>
              <FormField label={t('cloud.provider')} htmlFor="cloud-provider">
                <Select
                  id="cloud-provider"
                  value={form.provider}
                  onChange={(event) => selectProvider(event.target.value as CloudProvider)}
                >
                  {PROVIDERS.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
                </Select>
              </FormField>
              <FormField label={t('cloud.layer')} htmlFor="cloud-layer">
                <Select id="cloud-layer" value={form.layer} onChange={(event) => updateForm('layer', event.target.value as CloudLayer)}>
                  {LAYERS.map((layer) => <option key={layer} value={layer}>{layer} · {t(layer === 'FE' ? 'cloud.fe' : layer === 'BE' ? 'cloud.be' : 'cloud.db')}</option>)}
                </Select>
              </FormField>
              {(form.provider === 'VERCEL' || form.provider === 'SUPABASE') && (
                <FormField
                  label={t(form.provider === 'VERCEL' ? 'cloud.teamId' : 'cloud.projectRef')}
                  htmlFor="cloud-project-ref"
                  optional
                >
                  <Input
                    id="cloud-project-ref"
                    value={form.projectRef}
                    onChange={(event) => updateForm('projectRef', event.target.value)}
                    placeholder={t(form.provider === 'VERCEL' ? 'cloud.teamIdPlaceholder' : 'cloud.projectRefPlaceholder')}
                  />
                </FormField>
              )}
            </div>
            <FormField label={t('cloud.apiBaseUrl')} htmlFor="cloud-base-url">
              <Input id="cloud-base-url" type="url" value={form.baseUrl} onChange={(event) => updateForm('baseUrl', event.target.value)} required />
            </FormField>
            <FormField label={t('cloud.token')} htmlFor="cloud-token">
              <div className="relative">
                <Input
                  id="cloud-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.apiToken}
                  onChange={(event) => updateForm('apiToken', event.target.value)}
                  required={!editing}
                  placeholder={editing ? t('cloud.tokenKeep') : ''}
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={showToken ? t('cloud.hideToken') : t('cloud.showToken')}
                  onClick={() => setShowToken((visible) => !visible)}
                >
                  {showToken ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                <span>{t(PROVIDER_HELP[form.provider])}</span>
                <a
                  href={TOKEN_PORTAL_URLS[form.provider]}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-0.5 font-medium text-primary hover:underline"
                >
                  {t('cloud.getTokenLink')}
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </FormField>
            <FormField label={t('cloud.healthUrl')} htmlFor="cloud-health-url" optional>
              <Input id="cloud-health-url" type="url" value={form.healthCheckUrl} onChange={(event) => updateForm('healthCheckUrl', event.target.value)} placeholder="https://example.com/health" />
            </FormField>
            {testResult && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                  testResult.reachable ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400' : 'border-destructive/30 bg-destructive/5 text-destructive'
                }`}
              >
                {testResult.reachable ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                <span>{testResult.message} · {testResult.latencyMs} ms</span>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => void testForm()} disabled={testing || saving}>
                {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                {t('cloud.test')}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>{t('common.cancel')}</Button>
              <Button type="submit" disabled={saving || testing}>
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {saving ? t('cloud.saving') : t('cloud.saveConnection')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !confirmLoading && !open && setConfirmAction(null)}
        title={confirmAction?.kind === 'delete' ? t('cloud.confirmDeleteTitle') : t('cloud.confirmRedeployTitle')}
        description={confirmAction?.kind === 'delete' ? t('cloud.confirmDeleteDescription') : t('cloud.confirmRedeployDescription')}
        confirmLabel={confirmAction?.kind === 'delete' ? t('common.delete') : t('cloud.redeploy')}
        loading={confirmLoading}
        onConfirm={confirmOperation}
      />
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <p className="truncate text-[9px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}

function FormField({
  label,
  htmlFor,
  optional = false,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-[11px] font-medium text-foreground">
        {label}{optional && <span className="ml-1 font-normal text-muted-foreground">({t('cloud.optional')})</span>}
      </label>
      {children}
    </div>
  );
}
