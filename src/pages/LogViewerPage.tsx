import { useCallback, useEffect, useState } from 'react';
import { FileText, RefreshCw, AlertCircle, Activity, Server, Database } from 'lucide-react';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';
import type { FailoverEventDto, SiteStatusDto } from '@/types/api';

export function LogViewerPage() {
  const { activeEnv: selectedEnv } = useEnvironment();
  const { pushToast } = useToast();
  const [siteStatus, setSiteStatus] = useState<SiteStatusDto | null>(null);
  const [backendLogs, setBackendLogs] = useState<string>('');
  const [failoverEvents, setFailoverEvents] = useState<FailoverEventDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [logLines, setLogLines] = useState(100);

  const fetchSiteStatus = useCallback(async () => {
    if (!selectedEnv || selectedEnv.type === 'LOCAL') return;
    try {
      const data = await apiClient.getAdminSiteStatus(selectedEnv.id);
      setSiteStatus(data);
    } catch (error) {
      console.error('Failed to fetch site status:', error);
    }
  }, [selectedEnv]);

  const fetchBackendLogs = useCallback(async () => {
    if (!selectedEnv || selectedEnv.type === 'LOCAL') return;
    try {
      const data = await apiClient.getAdminBackendLogs(selectedEnv.id, logLines);
      setBackendLogs(data.logs);
    } catch (error) {
      console.error('Failed to fetch backend logs:', error);
      pushToast({ title: 'Failed to fetch logs', variant: 'error' });
    }
  }, [selectedEnv, logLines, pushToast]);

  const fetchFailoverEvents = useCallback(async () => {
    if (!selectedEnv || selectedEnv.type === 'LOCAL') return;
    try {
      const data = await apiClient.getAdminFailoverEvents(selectedEnv.id, 50);
      setFailoverEvents(data);
    } catch (error) {
      console.error('Failed to fetch failover events:', error);
    }
  }, [selectedEnv]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([fetchSiteStatus(), fetchBackendLogs(), fetchFailoverEvents()]);
    } finally {
      setLoading(false);
    }
  }, [fetchSiteStatus, fetchBackendLogs, fetchFailoverEvents]);

  useEffect(() => {
    if (selectedEnv && selectedEnv.type !== 'LOCAL') {
      refreshAll();
    }
  }, [selectedEnv, refreshAll]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      refreshAll();
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshAll]);

  if (!selectedEnv || selectedEnv.type === 'LOCAL') {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">Please select a remote environment</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Log viewer only works with DC/DR remote environments
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">System Logs - {selectedEnv.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time logs from backend services and failover events
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={refreshAll}
            disabled={loading}
            className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
              autoRefresh
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface hover:bg-accent'
            }`}
          >
            <Activity className="h-4 w-4" />
            Auto (5s)
          </button>
        </div>
      </div>

      {/* Site Status Card */}
      {siteStatus && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="mb-3 flex items-center gap-2">
            <Server className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Active Site Status</h3>
          </div>
          <div className="flex items-center gap-6">
            <div
              className={`rounded-md px-4 py-2 text-lg font-bold ${
                siteStatus.site === 'DC'
                  ? 'bg-blue-500/20 text-blue-500'
                  : 'bg-orange-500/20 text-orange-500'
              }`}
            >
              {siteStatus.site} - {siteStatus.hostname}
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  siteStatus.backendStatus === 'active'
                    ? 'bg-green-500/20 text-green-500'
                    : 'bg-red-500/20 text-red-500'
                }`}
              >
                Backend: {siteStatus.backendStatus}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-medium text-blue-500">
                <Database className="h-3 w-3" />
                DB: {siteStatus.dbReplication}
              </span>
            </div>
            <div className="ml-auto text-xs text-muted-foreground">
              {new Date(siteStatus.timestamp).toLocaleString('vi-VN')}
            </div>
          </div>
        </div>
      )}

      {/* Failover Events Timeline */}
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Failover Events</h3>
          </div>
          <span className="text-sm text-muted-foreground">Last 50 events</span>
        </div>
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {failoverEvents.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No events found</p>
          ) : (
            failoverEvents.map((event, idx) => (
              <div key={idx} className="flex items-start gap-3 border-b border-border pb-2 last:border-0">
                <div
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    event.eventType === 'FAILOVER'
                      ? 'bg-orange-500'
                      : event.eventType === 'FAILBACK'
                        ? 'bg-green-500'
                        : 'bg-blue-500'
                  }`}
                />
                <div className="flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-muted-foreground">{event.timestamp}</span>
                    <span className="text-xs font-medium text-foreground">{event.hostname}</span>
                  </div>
                  <p className="mt-1 text-sm">{event.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Backend Service Logs */}
      <div className="flex-1 rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Backend Service Logs</h3>
          </div>
          <select
            value={logLines}
            onChange={(e) => setLogLines(Number(e.target.value))}
            className="rounded-md border border-border bg-surface px-3 py-1 text-sm"
          >
            <option value={50}>50 lines</option>
            <option value={100}>100 lines</option>
            <option value={200}>200 lines</option>
            <option value={500}>500 lines</option>
            <option value={1000}>1000 lines</option>
          </select>
        </div>
        <pre className="max-h-96 overflow-auto rounded-md bg-black p-4 font-mono text-xs text-green-400">
          {backendLogs || 'No logs available'}
        </pre>
      </div>
    </div>
  );
}
