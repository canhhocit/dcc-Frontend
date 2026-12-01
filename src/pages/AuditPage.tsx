import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatTimestamp } from '@/lib/utils';
import type { AuditPage as AuditPageData } from '@/types/api';

export function AuditPage() {
  const { refreshTick } = useAppStatus();

  const [data, setData] = React.useState<AuditPageData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);

  const [actionFilter, setActionFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [page, setPage] = React.useState(0);
  const [size, setSize] = React.useState(25);

  const loadAudit = React.useCallback(async () => {
    setError(null);
    try {
      const res = await apiClient.getAuditLogs({
        page,
        size,
        action: actionFilter.trim(),
        status: statusFilter,
      });
      setData(res);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'Failed to load audit logs',
        code: err instanceof ApiClientError ? err.code : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [actionFilter, page, size, statusFilter]);

  React.useEffect(() => {
    void loadAudit();
  }, [loadAudit, refreshTick]);

  const handleResetFilters = () => {
    setActionFilter('');
    setStatusFilter('');
    setPage(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-60">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              placeholder="Filter by action (e.g. CONTAINER_STOP)"
              aria-label="Filter by action"
              className="pl-8 font-mono"
            />
          </div>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILED">Failed</option>
          </Select>

          <Select
            aria-label="Rows per page"
            value={String(size)}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
          >
            <option value="10">10 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </Select>

          {(actionFilter || statusFilter) && (
            <Button variant="ghost" size="sm" onClick={handleResetFilters}>
              Clear filters
            </Button>
          )}
        </div>

        <Button variant="outline" size="sm" onClick={() => void loadAudit()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <Card className="p-4 space-y-3" aria-busy="true">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : error ? (
        <ErrorState
          title="Failed to load audit history"
          message={error.message}
          code={error.code}
          onRetry={() => {
            setLoading(true);
            void loadAudit();
          }}
        />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-4 w-4" />}
          title="No audit events recorded"
          description={
            actionFilter || statusFilter
              ? 'No operations match your current filter criteria.'
              : 'Actions such as container lifecycle changes, image operations, and settings updates will appear here.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((entry) => (
                  <tr key={entry.id} className="hover:bg-accent/30">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {formatTimestamp(entry.timestamp)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      <span className="text-muted-foreground">{entry.targetType}:</span>{' '}
                      <span className="text-foreground">{entry.targetId}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <StatusBadge status={entry.status} />
                    </td>
                    <td className="max-w-md truncate px-4 py-2.5 text-muted-foreground" title={entry.message}>
                      {entry.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-elevated/30 px-4 py-2.5 text-xs text-muted-foreground">
            <span className="font-mono text-[11px] tabular-nums">
              Showing {data.page * data.size + 1}–
              {Math.min((data.page + 1) * data.size, data.totalElements)} of {data.totalElements}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] tabular-nums">
                Page {data.page + 1} of {Math.max(1, data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={data.page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={data.page + 1 >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
