import * as React from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  Play,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent } from '@/components/ui/drawer';
import { EmptyState } from '@/components/common/EmptyState';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type {
  DeployMonitorDto,
  DeployMonitorStatusDto,
  JenkinsConnectionDto,
  JenkinsJobDto,
  JenkinsTestResultDto,
} from '@/types/api';

function statusBadgeVariant(status: string): 'success' | 'warning' | 'destructive' | 'info' | 'muted' {
  switch (status.toUpperCase()) {
    case 'HEALTHY':
    case 'SUCCESS':
    case 'ACTIVE':
      return 'success';
    case 'BUILDING':
    case 'IN_PROGRESS':
      return 'info';
    case 'DEGRADED':
    case 'UNSTABLE':
      return 'warning';
    case 'FAILED':
    case 'FAILURE':
    case 'ABORTED':
      return 'destructive';
    default:
      return 'muted';
  }
}

export function CicdPage() {
  const { environments } = useEnvironment();
  const { t } = useLanguage();
  const { pushToast } = useToast();

  const remoteEnvs = React.useMemo(
    () => environments.filter((e) => e.type === 'SSH_LINUX'),
    [environments],
  );

  const [connections, setConnections] = React.useState<JenkinsConnectionDto[]>([]);
  const [selectedConnId, setSelectedConnId] = React.useState<string>('');
  const [jobs, setJobs] = React.useState<JenkinsJobDto[]>([]);
  const [jobsLoading, setJobsLoading] = React.useState(false);
  const [jobSearch, setJobSearch] = React.useState('');
  const [jobStatusFilter, setJobStatusFilter] = React.useState<'all' | 'success' | 'failed' | 'building'>('all');
  const [selectedPrefix, setSelectedPrefix] = React.useState<string>('all');

  const [monitors, setMonitors] = React.useState<DeployMonitorDto[]>([]);
  const [monitorStatuses, setMonitorStatuses] = React.useState<Record<string, DeployMonitorStatusDto>>({});
  const [verifyingId, setVerifyingId] = React.useState<string | null>(null);
  const [verifyingAll, setVerifyingAll] = React.useState(false);
  const [autoRefresh, setAutoRefresh] = React.useState(true);
  const initialVerifiedRef = React.useRef(false);

  // Jenkins connection modal
  const [jenkinsModalOpen, setJenkinsModalOpen] = React.useState(false);
  const [jName, setJName] = React.useState('');
  const [jUrl, setJUrl] = React.useState('');
  const [jUser, setJUser] = React.useState('');
  const [jToken, setJToken] = React.useState('');
  const [jInsecure, setJInsecure] = React.useState(false);
  const [jTesting, setJTesting] = React.useState(false);
  const [jTestResult, setJTestResult] = React.useState<JenkinsTestResultDto | null>(null);
  const [jSaving, setJSaving] = React.useState(false);

  // Deploy monitor modal
  const [monitorModalOpen, setMonitorModalOpen] = React.useState(false);
  const [mName, setMName] = React.useState('');
  const [mConnId, setMConnId] = React.useState('');
  const [mJobName, setMJobName] = React.useState('');
  const [mEnvId, setMEnvId] = React.useState('');
  const [mServiceName, setMServiceName] = React.useState('');
  const [mHealthUrl, setMHealthUrl] = React.useState('');
  const [mSaving, setMSaving] = React.useState(false);

  // Confirmations
  const [triggerTarget, setTriggerTarget] = React.useState<{ connId: string; jobName: string } | null>(null);
  const [triggering, setTriggering] = React.useState(false);
  const [deleteConnTarget, setDeleteConnTarget] = React.useState<JenkinsConnectionDto | null>(null);
  const [deleteMonitorTarget, setDeleteMonitorTarget] = React.useState<DeployMonitorDto | null>(null);

  // Console Drawer
  const [consoleTarget, setConsoleTarget] = React.useState<{
    connId: string;
    jobName: string;
    buildNumber: number;
  } | null>(null);
  const [consoleText, setConsoleText] = React.useState('');
  const [consoleBuilding, setConsoleBuilding] = React.useState(false);
  const [consoleResult, setConsoleResult] = React.useState<string | null>(null);
  const consoleOffsetRef = React.useRef(0);

  const loadAll = React.useCallback(async () => {
    try {
      const [conns, mons] = await Promise.all([
        apiClient.getJenkinsConnections(),
        apiClient.getDeployMonitors(),
      ]);
      setConnections(conns);
      setMonitors(mons);
      if (conns.length > 0 && !conns.some((c) => c.id === selectedConnId)) {
        setSelectedConnId(conns[0].id);
      }
    } catch (err) {
      pushToast({
        title: 'Failed to load CI/CD configuration',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    }
  }, [pushToast, selectedConnId]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadJobs = React.useCallback(async (connId: string) => {
    if (!connId) {
      setJobs([]);
      return;
    }
    setJobsLoading(true);
    try {
      const data = await apiClient.getJenkinsJobs(connId);
      setJobs(data);
    } catch (err) {
      pushToast({
        title: 'Failed to fetch Jenkins jobs',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setJobsLoading(false);
    }
  }, [pushToast]);

  React.useEffect(() => {
    if (selectedConnId) {
      void loadJobs(selectedConnId);
    }
  }, [selectedConnId, loadJobs]);

  const verifyMonitor = async (monitor: DeployMonitorDto) => {
    setVerifyingId(monitor.id);
    try {
      const status = await apiClient.getDeployMonitorStatus(monitor.id);
      setMonitorStatuses((prev) => ({ ...prev, [monitor.id]: status }));
    } catch (err) {
      pushToast({
        title: `Verify failed for ${monitor.name}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleTestJenkins = async () => {
    setJTesting(true);
    setJTestResult(null);
    try {
      const res = await apiClient.testJenkinsConnection({
        baseUrl: jUrl.trim(),
        username: jUser.trim(),
        apiToken: jToken,
        insecureTls: jInsecure,
      });
      setJTestResult(res);
    } catch (err) {
      setJTestResult({
        reachable: false,
        version: null,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Connection test failed',
      });
    } finally {
      setJTesting(false);
    }
  };

  const handleCreateJenkins = async (e: React.FormEvent) => {
    e.preventDefault();
    setJSaving(true);
    try {
      const created = await apiClient.createJenkinsConnection({
        name: jName.trim(),
        baseUrl: jUrl.trim(),
        username: jUser.trim(),
        apiToken: jToken,
        insecureTls: jInsecure,
      });
      pushToast({ title: `Added Jenkins "${created.name}"`, variant: 'success' });
      setJenkinsModalOpen(false);
      setJName('');
      setJUrl('');
      setJUser('');
      setJToken('');
      setJTestResult(null);
      setSelectedConnId(created.id);
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to save Jenkins connection',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setJSaving(false);
    }
  };

  const handleCreateMonitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setMSaving(true);
    try {
      const created = await apiClient.createDeployMonitor({
        name: mName.trim(),
        jenkinsConnectionId: mConnId || selectedConnId,
        jobName: mJobName.trim(),
        ...(mEnvId ? { environmentId: mEnvId } : {}),
        ...(mServiceName.trim() ? { serviceName: mServiceName.trim() } : {}),
        ...(mHealthUrl.trim() ? { healthUrl: mHealthUrl.trim() } : {}),
      });
      pushToast({ title: `Created deploy monitor "${created.name}"`, variant: 'success' });
      setMonitorModalOpen(false);
      setMName('');
      setMJobName('');
      setMServiceName('');
      setMHealthUrl('');
      await loadAll();
      await verifyMonitor(created);
    } catch (err) {
      pushToast({
        title: 'Failed to create deploy monitor',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setMSaving(false);
    }
  };

  const handleTriggerConfirm = async () => {
    if (!triggerTarget) return;
    setTriggering(true);
    try {
      const res = await apiClient.triggerJenkinsBuild(triggerTarget.connId, triggerTarget.jobName);
      pushToast({ title: res.message, variant: 'success' });
      setTriggerTarget(null);
      void loadJobs(triggerTarget.connId);
    } catch (err) {
      pushToast({
        title: 'Failed to trigger build',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setTriggering(false);
    }
  };

  // Console polling loop while drawer is open and building
  React.useEffect(() => {
    if (!consoleTarget) return;
    let cancelled = false;
    consoleOffsetRef.current = 0;
    setConsoleText('');
    setConsoleBuilding(true);
    setConsoleResult(null);

    const poll = async () => {
      try {
        const chunk = await apiClient.getJenkinsBuildConsole(
          consoleTarget.connId,
          consoleTarget.jobName,
          consoleTarget.buildNumber,
          consoleOffsetRef.current,
        );
        if (cancelled) return;
        if (chunk.text) {
          setConsoleText((prev) => prev + chunk.text);
        }
        consoleOffsetRef.current = chunk.nextStart;
        setConsoleBuilding(chunk.building || chunk.moreData);
        setConsoleResult(chunk.result);
        if ((chunk.building || chunk.moreData) && !cancelled) {
          setTimeout(() => void poll(), 2000);
        }
      } catch (err) {
        if (!cancelled) {
          setConsoleBuilding(false);
          pushToast({
            title: 'Console fetch error',
            description: err instanceof Error ? err.message : 'Unknown error',
            variant: 'error',
          });
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
    };
  }, [consoleTarget, pushToast]);

  const verifyAllMonitors = React.useCallback(async () => {
    if (monitors.length === 0) return;
    setVerifyingAll(true);
    try {
      const entries = await Promise.all(
        monitors.map(async (m) => {
          const st = await apiClient.getDeployMonitorStatus(m.id);
          return [m.id, st] as const;
        }),
      );
      setMonitorStatuses((prev) => {
        const next = { ...prev };
        for (const [id, st] of entries) next[id] = st;
        return next;
      });
    } catch (err) {
      pushToast({
        title: 'Verify all failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setVerifyingAll(false);
    }
  }, [monitors, pushToast]);

  // Auto-verify all monitors on first load, and poll while autoRefresh is enabled
  React.useEffect(() => {
    if (monitors.length === 0) return;
    if (!initialVerifiedRef.current) {
      initialVerifiedRef.current = true;
      void verifyAllMonitors();
    }
  }, [monitors, verifyAllMonitors]);

  React.useEffect(() => {
    if (!autoRefresh || monitors.length === 0) return;
    const anyBuilding = Object.values(monitorStatuses).some((s) => s.lastBuildBuilding);
    const intervalMs = anyBuilding ? 5000 : 15000;
    const timer = window.setInterval(() => {
      void verifyAllMonitors();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoRefresh, monitors.length, monitorStatuses, verifyAllMonitors]);

  const jobPrefixes = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) {
      const dash = job.name.indexOf('-');
      const under = job.name.indexOf('_');
      const sep = dash > 0 && under > 0 ? Math.min(dash, under) : Math.max(dash, under);
      const prefix = sep > 0 ? job.name.slice(0, sep) : 'other';
      counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => a[0].localeCompare(b[0]));
  }, [jobs]);

  const filteredJobs = React.useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    return jobs.filter((job) => {
      const statusLabel = (
        job.lastBuildBuilding ? 'BUILDING' : job.lastBuildResult ?? 'IDLE'
      ).toUpperCase();
      if (jobStatusFilter === 'success' && statusLabel !== 'SUCCESS') return false;
      if (jobStatusFilter === 'failed' && statusLabel !== 'FAILURE' && statusLabel !== 'ABORTED') return false;
      if (jobStatusFilter === 'building' && statusLabel !== 'BUILDING') return false;
      if (selectedPrefix !== 'all') {
        const lower = job.name.toLowerCase();
        if (!lower.startsWith(`${selectedPrefix.toLowerCase()}-`) && !lower.startsWith(`${selectedPrefix.toLowerCase()}_`)) {
          return false;
        }
      }
      if (q && !job.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [jobs, jobSearch, jobStatusFilter, selectedPrefix]);

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Connect Jenkins servers, trigger builds, inspect live console output, and verify remote VM systemd + HTTP health after deploy.
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setJenkinsModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('cicd.addJenkins')}
          </Button>
          <Button
            size="sm"
            disabled={connections.length === 0}
            onClick={() => {
              setMConnId(selectedConnId || connections[0]?.id || '');
              setMonitorModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('cicd.addMonitor')}
          </Button>
        </div>
      </div>

      {/* Deploy Monitors */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            {t('cicd.monitorsTitle')} ({monitors.length})
          </h2>
          {monitors.length > 0 && (
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="rounded border-border"
                />
                {t('cicd.autoRefresh')}
              </label>
              <Button
                variant="outline"
                size="sm"
                disabled={verifyingAll}
                onClick={() => void verifyAllMonitors()}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', verifyingAll && 'animate-spin')} />
                {t('cicd.verifyAll')}
              </Button>
            </div>
          )}
        </div>

        {monitors.length === 0 ? (
          <EmptyState
            icon={<GitBranch className="h-4 w-4" />}
            title="No deploy monitors configured"
            description="Link a Jenkins job (e.g. manage-wifi-be) to a remote VM systemd service (e.g. wifi-backend.service) and health URL to verify every deploy in one click."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {monitors.map((m) => {
              const st = monitorStatuses[m.id];
              const isVerifying = verifyingId === m.id;
              const borderClass = !st
                ? ''
                : st.overallStatus === 'HEALTHY'
                  ? 'border-l-4 border-l-emerald-500'
                  : st.overallStatus === 'BUILDING'
                    ? 'border-l-4 border-l-blue-500'
                    : st.overallStatus === 'DEGRADED'
                      ? 'border-l-4 border-l-amber-500'
                      : st.overallStatus === 'FAILED'
                        ? 'border-l-4 border-l-red-500'
                        : '';
              const targetEnvName =
                remoteEnvs.find((e) => e.id === m.environmentId)?.name ?? m.environmentId;

              return (
                <Card key={m.id} className={cn(borderClass)}>
                  <CardHeader className="pb-2">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <span className="truncate">{m.name}</span>
                        {st && (
                          <Badge variant={statusBadgeVariant(st.overallStatus)}>
                            {st.overallStatus}
                          </Badge>
                        )}
                      </CardTitle>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {m.jobName}
                        {targetEnvName ? ` → ${targetEnvName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isVerifying}
                        onClick={() => void verifyMonitor(m)}
                      >
                        <RefreshCw className={cn('h-3.5 w-3.5', isVerifying && 'animate-spin')} />
                        {t('cicd.verify')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setTriggerTarget({ connId: m.jenkinsConnectionId, jobName: m.jobName })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        {t('cicd.build')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => setDeleteMonitorTarget(m)}
                        aria-label={`Delete monitor ${m.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {!st ? (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Checking Jenkins build, VM service, and health endpoint...</span>
                      </div>
                    ) : (
                      <>
                        {/* 3-Stage ArgoCD-style Visual Pipeline */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-center">
                          {/* Stage 1: Jenkins Build */}
                          <div className="rounded-md border border-border bg-background/80 px-2.5 py-2">
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              1. Jenkins Build
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                              <span
                                className={cn(
                                  'h-2 w-2 rounded-full shrink-0',
                                  st.lastBuildBuilding
                                    ? 'bg-blue-500 animate-pulse'
                                    : st.lastBuildResult === 'SUCCESS'
                                      ? 'bg-emerald-500'
                                      : 'bg-red-500',
                                )}
                              />
                              <span>
                                {st.lastBuildNumber ? `#${st.lastBuildNumber}` : 'N/A'}{' '}
                                {st.lastBuildBuilding ? 'BUILDING' : st.lastBuildResult ?? ''}
                              </span>
                            </div>
                          </div>

                          <ArrowRight className="hidden sm:block h-3.5 w-3.5 text-muted-foreground" />

                          {/* Stage 2: VM Service */}
                          <div className="rounded-md border border-border bg-background/80 px-2.5 py-2">
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              2. VM Service
                            </div>
                            {st.serviceChecked ? (
                              <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                                <span
                                  className={cn(
                                    'h-2 w-2 rounded-full shrink-0',
                                    st.serviceActiveState === 'active'
                                      ? 'bg-emerald-500'
                                      : 'bg-red-500',
                                  )}
                                />
                                <span className="truncate">
                                  {st.serviceActiveState}/{st.serviceSubState ?? '?'}
                                </span>
                              </div>
                            ) : (
                              <div className="mt-1 font-mono text-[11px] text-muted-foreground">Not linked</div>
                            )}
                          </div>

                          <ArrowRight className="hidden sm:block h-3.5 w-3.5 text-muted-foreground" />

                          {/* Stage 3: Health URL */}
                          <div className="rounded-md border border-border bg-background/80 px-2.5 py-2">
                            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              3. Health URL
                            </div>
                            {st.healthChecked ? (
                              <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                                <span
                                  className={cn(
                                    'h-2 w-2 rounded-full shrink-0',
                                    st.healthHealthy ? 'bg-emerald-500' : 'bg-red-500',
                                  )}
                                />
                                <span>
                                  HTTP {st.healthStatusCode ?? 'ERR'} · {st.healthLatencyMs}ms
                                </span>
                              </div>
                            ) : (
                              <div className="mt-1 font-mono text-[11px] text-muted-foreground">Not configured</div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono truncate">
                            {st.serviceUnit ?? ''}
                            {st.serviceActiveSince ? ` · Active since ${st.serviceActiveSince}` : ''}
                          </span>
                          {st.lastBuildNumber && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                              onClick={() =>
                                setConsoleTarget({
                                  connId: m.jenkinsConnectionId,
                                  jobName: m.jobName,
                                  buildNumber: st.lastBuildNumber!,
                                })
                              }
                            >
                              <Terminal className="h-3 w-3" />
                              Console #{st.lastBuildNumber}
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Jenkins Connections & Jobs */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <GitBranch className="h-3.5 w-3.5" />
            Jenkins Servers & Jobs ({connections.length})
          </h2>
          {connections.length > 0 && (
            <div className="flex items-center gap-2">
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
                disabled={jobsLoading || !selectedConnId}
                onClick={() => void loadJobs(selectedConnId)}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', jobsLoading && 'animate-spin')} />
                Refresh Jobs
              </Button>
              {selectedConnId && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive"
                  onClick={() => {
                    const target = connections.find((c) => c.id === selectedConnId);
                    if (target) setDeleteConnTarget(target);
                  }}
                  title="Delete selected Jenkins connection"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}
        </div>

        {connections.length === 0 ? (
          <EmptyState
            icon={<GitBranch className="h-4 w-4" />}
            title="No Jenkins servers connected"
            description="Add your Jenkins URL and API token to browse jobs, trigger builds, and stream build console logs."
            action={
              <Button size="sm" onClick={() => setJenkinsModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Jenkins
              </Button>
            }
          />
        ) : (
          <Card className="overflow-hidden">
            {/* Job Search, Status Filter & Prefix Groups */}
            <div className="space-y-2 border-b border-border bg-surface-elevated/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    placeholder={`Search ${jobs.length} jobs (e.g. manage-wifi, dnt-hub)...`}
                    className="h-8 pl-8 text-xs font-mono"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'success', 'failed', 'building'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setJobStatusFilter(st)}
                      className={cn(
                        'rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors',
                        jobStatusFilter === st
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              {jobPrefixes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mr-1">
                    Groups:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedPrefix('all')}
                    className={cn(
                      'rounded border px-2 py-0.5 font-mono text-[10px] transition-colors',
                      selectedPrefix === 'all'
                        ? 'border-primary bg-primary/10 text-primary font-medium'
                        : 'border-border text-muted-foreground hover:text-foreground',
                    )}
                  >
                    All ({jobs.length})
                  </button>
                  {jobPrefixes.map(([prefix, count]) => (
                    <button
                      key={prefix}
                      type="button"
                      onClick={() => setSelectedPrefix(selectedPrefix === prefix ? 'all' : prefix)}
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[10px] transition-colors',
                        selectedPrefix === prefix
                          ? 'border-primary bg-primary/10 text-primary font-medium'
                          : 'border-border text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {prefix} ({count})
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">Job Name ({filteredJobs.length})</th>
                    <th className="px-4 py-2.5">Last Build</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                        {jobsLoading ? 'Loading Jenkins jobs...' : 'No matching jobs.'}
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map((job) => {
                      const statusLabel = job.lastBuildBuilding
                        ? 'BUILDING'
                        : job.lastBuildResult ?? (job.inQueue ? 'QUEUED' : 'IDLE');
                      return (
                        <tr key={job.name} className="hover:bg-accent/30">
                          <td className="px-4 py-2.5 font-mono font-medium">{job.name}</td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                            {job.lastBuildNumber ? `#${job.lastBuildNumber}` : '—'}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant={statusBadgeVariant(statusLabel)}>{statusLabel}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {job.lastBuildNumber && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setConsoleTarget({
                                      connId: selectedConnId,
                                      jobName: job.name,
                                      buildNumber: job.lastBuildNumber!,
                                    })
                                  }
                                >
                                  <Terminal className="h-3.5 w-3.5" />
                                  Console
                                </Button>
                              )}
                              <Button
                                size="sm"
                                disabled={!job.buildable}
                                onClick={() =>
                                  setTriggerTarget({ connId: selectedConnId, jobName: job.name })
                                }
                              >
                                <Play className="h-3.5 w-3.5" />
                                Build Now
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Add Jenkins Modal */}
      <Dialog open={jenkinsModalOpen} onOpenChange={setJenkinsModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Jenkins Server</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateJenkins} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Connection Name</label>
              <Input value={jName} onChange={(e) => setJName(e.target.value)} placeholder="Jenkins .46" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Jenkins Base URL</label>
              <Input value={jUrl} onChange={(e) => setJUrl(e.target.value)} placeholder="http://192.168.1.46:8080" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Username</label>
                <Input value={jUser} onChange={(e) => setJUser(e.target.value)} placeholder="admin" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">API Token / Password</label>
                <Input type="password" value={jToken} onChange={(e) => setJToken(e.target.value)} required />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <span className="text-xs">Allow self-signed HTTPS certificate</span>
              <Switch checked={jInsecure} onCheckedChange={setJInsecure} />
            </div>
            {jTestResult && (
              <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs">
                {jTestResult.reachable ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive" />
                )}
                <span>{jTestResult.message}</span>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" disabled={jTesting} onClick={() => void handleTestJenkins()}>
                {jTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlugZap className="h-3.5 w-3.5" />}
                Test Connection
              </Button>
              <Button type="submit" size="sm" disabled={jSaving}>
                Save Jenkins
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Deploy Monitor Modal */}
      <Dialog open={monitorModalOpen} onOpenChange={setMonitorModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Deploy & Health Monitor</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateMonitor} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Monitor Name</label>
              <Input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="DCDR Backend (.246)" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Jenkins Server</label>
                <select
                  value={mConnId}
                  onChange={(e) => setMConnId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
                >
                  {connections.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Jenkins Job Name</label>
                <Input value={mJobName} onChange={(e) => setMJobName(e.target.value)} placeholder="manage-wifi-be" required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Target SSH VM (optional)</label>
                <select
                  value={mEnvId}
                  onChange={(e) => setMEnvId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
                >
                  <option value="">None</option>
                  {remoteEnvs.map((env) => (
                    <option key={env.id} value={env.id}>{env.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Systemd Service (optional)</label>
                <Input value={mServiceName} onChange={(e) => setMServiceName(e.target.value)} placeholder="wifi-backend.service" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Health Check URL (optional)</label>
              <Input value={mHealthUrl} onChange={(e) => setMHealthUrl(e.target.value)} placeholder="https://wifi-haiphong-uat.duckdns.org/api/portal/init" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="submit" size="sm" disabled={mSaving}>
                Save Monitor
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Trigger Build Confirm */}
      <ConfirmDialog
        open={triggerTarget !== null}
        onOpenChange={(open) => { if (!open) setTriggerTarget(null); }}
        title={`Trigger build for "${triggerTarget?.jobName ?? ''}"?`}
        description="This will queue a new build on Jenkins and record an audit entry."
        confirmLabel="Trigger Build"
        loading={triggering}
        onConfirm={handleTriggerConfirm}
      />

      {/* Delete Jenkins Confirm */}
      <ConfirmDialog
        open={deleteConnTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteConnTarget(null); }}
        title={`Remove Jenkins "${deleteConnTarget?.name ?? ''}"?`}
        description="Removes the saved Jenkins URL and encrypted API token from DCC."
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={async () => {
          if (!deleteConnTarget) return;
          await apiClient.deleteJenkinsConnection(deleteConnTarget.id);
          setDeleteConnTarget(null);
          await loadAll();
        }}
      />

      {/* Delete Monitor Confirm */}
      <ConfirmDialog
        open={deleteMonitorTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteMonitorTarget(null); }}
        title={`Delete monitor "${deleteMonitorTarget?.name ?? ''}"?`}
        description="Removes this deploy monitor from DCC."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={async () => {
          if (!deleteMonitorTarget) return;
          await apiClient.deleteDeployMonitor(deleteMonitorTarget.id);
          setDeleteMonitorTarget(null);
          await loadAll();
        }}
      />

      {/* Live Console Output Drawer */}
      <Drawer open={consoleTarget !== null} onOpenChange={(open) => { if (!open) setConsoleTarget(null); }}>
        <DrawerContent
          className="max-w-3xl"
          title={consoleTarget ? `${consoleTarget.jobName} #${consoleTarget.buildNumber} Console` : 'Console'}
          subtitle={
            consoleBuilding
              ? 'Build in progress — polling console output...'
              : `Build finished${consoleResult ? `: ${consoleResult}` : ''}`
          }
        >
          <pre className="h-[78vh] overflow-auto rounded-md bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-all">
            {consoleText || 'Waiting for console output...'}
          </pre>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
