import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Pause,
  Play,
  Radio,
  RefreshCw,
  ScrollText,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useToast } from '@/contexts/ToastContext';
import { MAX_LOG_BUFFER_LINES, useLogStream, type BufferedLogLine } from '@/hooks/useLogStream';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DockerOfflineBanner } from '@/components/common/DockerOfflineBanner';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { cn, formatTimeShort } from '@/lib/utils';
import type { ContainerSummary, DockerStatus } from '@/types/api';

type StreamFilter = 'all' | 'stdout' | 'stderr';

const TAIL_OPTIONS = [50, 100, 200, 500, 1000, 2000];

const LogLineRow = React.memo(function LogLineRow({
  line,
  wrap,
}: {
  line: BufferedLogLine;
  wrap: boolean;
}) {
  const isStderr = line.stream === 'stderr';
  return (
    <div
      className={cn(
        'flex gap-2.5 border-l-2 px-3 py-0.5 font-mono text-[11px] leading-5 hover:bg-accent/40',
        isStderr
          ? 'border-l-red-500/70 bg-red-500/[0.04] text-red-600 dark:text-red-300'
          : 'border-l-transparent text-foreground',
      )}
    >
      <span className="shrink-0 select-none text-muted-foreground tabular-nums">
        {line.timestamp ? formatTimeShort(line.timestamp) : '—'}
      </span>
      <span
        className={cn(
          'w-11 shrink-0 select-none text-[10px] uppercase',
          isStderr ? 'text-red-500' : 'text-muted-foreground',
        )}
      >
        {line.stream}
      </span>
      <span className={cn('min-w-0 flex-1', wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre')}>
        {line.message}
      </span>
    </div>
  );
});

export function LogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, refreshTick, setDockerStatus } = useAppStatus();
  const { activeEnvId } = useEnvironment();
  const { pushToast } = useToast();

  const [dockerStatus, setLocalDockerStatus] = React.useState<DockerStatus | null>(null);
  const [containers, setContainers] = React.useState<ContainerSummary[]>([]);
  const [loadingContainers, setLoadingContainers] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  const selectedId = searchParams.get('container') ?? '';
  const [tail, setTail] = React.useState<number>(() => settings?.defaultLogTail ?? 200);
  const [keyword, setKeyword] = React.useState('');
  const [streamFilter, setStreamFilter] = React.useState<StreamFilter>('all');
  const [autoScroll, setAutoScroll] = React.useState(true);
  const [lineWrap, setLineWrap] = React.useState(true);
  const [fetchingTail, setFetchingTail] = React.useState(false);
  const [truncated, setTruncated] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const viewportRef = React.useRef<HTMLDivElement | null>(null);

  const {
    lines,
    status: streamStatus,
    statusMessage,
    droppedCount,
    connect,
    disconnect,
    togglePause,
    clearLines,
    replaceLines,
  } = useLogStream(selectedId || null, tail, activeEnvId);

  const prevEnvIdRef = React.useRef(activeEnvId);
  React.useEffect(() => {
    if (prevEnvIdRef.current !== activeEnvId) {
      prevEnvIdRef.current = activeEnvId;
      disconnect();
      clearLines();
      setContainers([]);
      setLoadingContainers(true);
      setSearchParams({}, { replace: true });
    }
  }, [activeEnvId, clearLines, disconnect, setSearchParams]);

  // Sync default tail when settings load
  React.useEffect(() => {
    if (settings?.defaultLogTail) {
      setTail(settings.defaultLogTail);
    }
  }, [settings?.defaultLogTail]);

  const loadContainers = React.useCallback(async () => {
    setError(null);
    try {
      const ds = await apiClient.getDockerStatus(activeEnvId);
      setLocalDockerStatus(ds);
      setDockerStatus(ds);
      if (!ds.available) {
        setContainers([]);
        setLoadingContainers(false);
        return;
      }
      const list = await apiClient.getContainers(true, activeEnvId);
      setContainers(list);
      setLoadingContainers(false);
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
          message: err instanceof Error ? err.message : 'Failed to load containers for logs',
          code: err instanceof ApiClientError ? err.code : undefined,
        });
      }
      setLoadingContainers(false);
    }
  }, [activeEnvId, setDockerStatus]);

  React.useEffect(() => {
    void loadContainers();
  }, [loadContainers, refreshTick]);

  // Auto-select first container if none selected
  React.useEffect(() => {
    if (!selectedId && containers.length > 0) {
      const preferred =
        containers.find((c) => c.state.toLowerCase() === 'running') ?? containers[0];
      setSearchParams({ container: preferred.id }, { replace: true });
    }
  }, [containers, selectedId, setSearchParams]);

  const fetchStaticTail = React.useCallback(
    async (containerId: string, tailCount: number) => {
      if (!containerId) return;
      disconnect();
      setFetchingTail(true);
      setError(null);
      try {
        const res = await apiClient.getContainerLogs(containerId, tailCount, true, activeEnvId);
        replaceLines(res.lines);
        setTruncated(res.truncated);
      } catch (err) {
        setError({
          message: err instanceof Error ? err.message : 'Failed to fetch container logs',
          code: err instanceof ApiClientError ? err.code : undefined,
        });
      } finally {
        setFetchingTail(false);
      }
    },
    [activeEnvId, disconnect, replaceLines],
  );

  // Fetch initial static logs when selected container changes
  React.useEffect(() => {
    if (selectedId && dockerStatus?.available) {
      void fetchStaticTail(selectedId, tail);
    }
  }, [selectedId, dockerStatus?.available, fetchStaticTail, tail]);

  const filteredLines = React.useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return lines.filter((line) => {
      if (streamFilter !== 'all' && line.stream !== streamFilter) return false;
      if (!q) return true;
      return (
        line.message.toLowerCase().includes(q) ||
        (line.timestamp?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [lines, keyword, streamFilter]);

  // Auto-scroll to bottom when lines update
  React.useEffect(() => {
    if (!autoScroll || !viewportRef.current) return;
    viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
  }, [filteredLines, autoScroll]);

  const handleCopy = async () => {
    const text = filteredLines
      .map((l) => `${l.timestamp ? `[${l.timestamp}] ` : ''}[${l.stream}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      pushToast({ title: `Copied ${filteredLines.length} log lines`, variant: 'success' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ title: 'Clipboard write failed', variant: 'error' });
    }
  };

  if (loadingContainers) {
    return (
      <Card className="p-4 space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-80 w-full" />
      </Card>
    );
  }

  if (dockerStatus && !dockerStatus.available) {
    return (
      <DockerOfflineBanner
        message={dockerStatus.message}
        onRetry={() => {
          setLoadingContainers(true);
          void loadContainers();
        }}
      />
    );
  }

  const isLiveActive =
    streamStatus === 'connecting' || streamStatus === 'streaming' || streamStatus === 'paused';

  return (
    <div className="flex flex-col gap-3">
      {/* Primary Controls */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <label htmlFor="log-container-select" className="text-xs font-medium text-muted-foreground">
              Container
            </label>
            <Select
              id="log-container-select"
              aria-label="Select container"
              value={selectedId}
              onChange={(e) => setSearchParams({ container: e.target.value })}
              className="min-w-[200px] font-mono"
            >
              {containers.length === 0 ? (
                <option value="">No containers</option>
              ) : (
                containers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.state})
                  </option>
                ))
              )}
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="log-tail-select" className="text-xs font-medium text-muted-foreground">
              Tail
            </label>
            <Select
              id="log-tail-select"
              aria-label="Tail line limit"
              value={String(tail)}
              onChange={(e) => setTail(Number(e.target.value))}
              className="font-mono"
            >
              {TAIL_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} lines
                </option>
              ))}
            </Select>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={!selectedId || fetchingTail}
            onClick={() => void fetchStaticTail(selectedId, tail)}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', fetchingTail && 'animate-spin')} aria-hidden="true" />
            Fetch Tail
          </Button>

          <div className="h-4 w-px bg-border" aria-hidden="true" />

          {!isLiveActive ? (
            <Button size="sm" disabled={!selectedId} onClick={connect}>
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              Live Stream
            </Button>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={togglePause}>
                {streamStatus === 'paused' ? (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </>
                )}
              </Button>
              <Button variant="destructive" size="sm" onClick={disconnect}>
                <Square className="h-3 w-3" aria-hidden="true" />
                Disconnect
              </Button>
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            <Badge
              variant={
                streamStatus === 'streaming'
                  ? 'success'
                  : streamStatus === 'paused' || streamStatus === 'connecting'
                    ? 'warning'
                    : streamStatus === 'error'
                      ? 'destructive'
                      : 'muted'
              }
            >
              {streamStatus === 'streaming'
                ? 'Streaming'
                : streamStatus === 'paused'
                  ? 'Paused'
                  : streamStatus === 'connecting'
                    ? 'Connecting'
                    : streamStatus === 'error'
                      ? 'Error'
                      : 'Static'}
            </Badge>
          </div>
        </div>

        {/* Filter & Display Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Filter logs by keyword..."
                aria-label="Filter logs by keyword"
                className="pl-8 font-mono"
              />
            </div>

            <div
              role="group"
              aria-label="Filter by log stream"
              className="inline-flex rounded-md border border-border bg-background p-0.5"
            >
              {(['all', 'stdout', 'stderr'] as const).map((stream) => (
                <button
                  key={stream}
                  type="button"
                  onClick={() => setStreamFilter(stream)}
                  aria-pressed={streamFilter === stream}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    streamFilter === stream
                      ? 'bg-accent text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {stream === 'all' ? 'All' : stream}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <Switch checked={autoScroll} onCheckedChange={setAutoScroll} aria-label="Auto-scroll logs" />
              <span>Auto-scroll</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <Switch checked={lineWrap} onCheckedChange={setLineWrap} aria-label="Wrap log lines" />
              <span>Wrap</span>
            </label>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleCopy()}
                disabled={filteredLines.length === 0}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Copy
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={clearLines}
                disabled={lines.length === 0}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {error && (
        <ErrorState
          title="Log fetch error"
          message={error.message}
          code={error.code}
          onRetry={() => selectedId && void fetchStaticTail(selectedId, tail)}
        />
      )}

      {/* Console Buffer */}
      {containers.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-4 w-4" />}
          title="No containers available"
          description="Start or create a Docker container to inspect or stream logs."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border bg-surface-elevated/60 px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="tabular-nums">
                Showing {filteredLines.length} of {lines.length} lines (max {MAX_LOG_BUFFER_LINES})
              </span>
              {truncated && <Badge variant="warning">Truncated</Badge>}
              {droppedCount > 0 && (
                <Badge variant="muted">{droppedCount} oldest trimmed</Badge>
              )}
            </div>
            {statusMessage && <span className="truncate">{statusMessage}</span>}
          </div>

          <div
            ref={viewportRef}
            role="log"
            aria-label="Container log output"
            className="h-[520px] overflow-auto bg-background py-1.5"
          >
            {fetchingTail ? (
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : filteredLines.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                {lines.length === 0
                  ? 'No log output received yet.'
                  : 'No log lines match the current filter.'}
              </div>
            ) : (
              filteredLines.map((line) => (
                <LogLineRow key={line._id} line={line} wrap={lineWrap} />
              ))
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
