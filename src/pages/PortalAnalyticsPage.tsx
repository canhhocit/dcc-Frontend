import * as React from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  MousePointerClick,
  RefreshCw,
  Send,
  Server,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient, getApiBaseUrl } from '@/lib/api-client';
import { formatTimeShort } from '@/lib/utils';

// ─── Type aliases ────────────────────────────────────────────────────────────

type SummaryData   = Awaited<ReturnType<typeof apiClient.getPortalAnalyticsSummary>>;
type ApiSummary    = Awaited<ReturnType<typeof apiClient.getApiMonitoringSummary>>;
type EndpointStats = ApiSummary['topEndpoints'][0];
type RecentApiReq  = ApiSummary['recentRequests'][0];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildLinePoints(
  values: number[],
  padL: number, padT: number, innerW: number, innerH: number, yMax: number,
): Array<{ x: number; y: number; v: number }> {
  const safeMax = Math.max(1, yMax);
  return values.map((v, idx) => {
    const x =
      values.length <= 1 ? padL + innerW / 2
        : padL + (idx / (values.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(v, safeMax));
    const y = padT + innerH - (clamped / safeMax) * innerH;
    return { x, y, v };
  });
}

function pct(num: number, denom: number): string {
  if (denom === 0) return '—';
  return `${Math.round((num / denom) * 100)}%`;
}

function latencyColor(ms: number): string {
  if (ms < 200) return 'text-emerald-500';
  if (ms < 500) return 'text-amber-500';
  return 'text-red-500';
}

function statusColor(code: number): string {
  if (code < 300) return 'text-emerald-500';
  if (code < 400) return 'text-blue-500';
  if (code < 500) return 'text-amber-500';
  return 'text-red-500';
}

// ─── Endpoint Detail Modal ────────────────────────────────────────────────────

function EndpointDetailModal({
  ep,
  recentRequests,
  onClose,
  isVi,
}: {
  ep: EndpointStats;
  recentRequests: RecentApiReq[];
  onClose: () => void;
  isVi: boolean;
}) {
  const related = recentRequests
    .filter((r) => r.method === ep.method && r.endpoint === ep.endpoint)
    .slice(0, 30);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-5 py-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {ep.method}
            </Badge>
            <span className="font-mono text-sm text-foreground">{ep.endpoint}</span>
          </div>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted">
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Stats row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={isVi ? 'Tổng request' : 'Total'} value={ep.totalRequests} />
            <Stat label={isVi ? 'Thành công' : 'Success'} value={pct(ep.successCount, ep.totalRequests)} />
            <Stat label={isVi ? 'TB latency' : 'Avg latency'} value={`${ep.avgLatencyMs} ms`} colored={latencyColor(ep.avgLatencyMs)} />
            <Stat label="P95" value={`${ep.p95LatencyMs} ms`} colored={latencyColor(ep.p95LatencyMs)} />
          </div>

          {/* DC / DR breakdown */}
          {(ep.dcRequests > 0 || ep.drRequests > 0) && (
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span>DC: <strong className="text-foreground">{ep.dcRequests}</strong></span>
              <span>DR: <strong className="text-foreground">{ep.drRequests}</strong></span>
            </div>
          )}

          {/* Recent requests */}
          <div>
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
              {isVi ? 'Request gần nhất' : 'Recent requests'}
            </h3>
            {related.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {isVi ? 'Chưa có dữ liệu trong bộ nhớ' : 'No recent data in memory'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="pb-1.5 pr-3">{isVi ? 'Thời gian' : 'Time'}</th>
                      <th className="pb-1.5 pr-3">Status</th>
                      <th className="pb-1.5 pr-3">{isVi ? 'Thời lượng' : 'Duration'}</th>
                      <th className="pb-1.5 pr-3">Site</th>
                      <th className="pb-1.5">Session</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {related.map((r) => (
                      <tr key={r.requestId}>
                        <td className="py-1 pr-3 text-muted-foreground">{formatTimeShort(r.timestamp)}</td>
                        <td className={`py-1 pr-3 font-semibold ${statusColor(r.statusCode)}`}>{r.statusCode}</td>
                        <td className={`py-1 pr-3 ${latencyColor(r.durationMs)}`}>{r.durationMs} ms</td>
                        <td className="py-1 pr-3 text-muted-foreground">{r.deploymentSite ?? '—'}</td>
                        <td className="py-1 text-muted-foreground">{r.sessionId.slice(0, 8)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  colored,
}: {
  label: string;
  value: string | number;
  colored?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-mono text-lg font-semibold ${colored ?? 'text-foreground'}`}>
        {value}
      </p>
    </div>
  );
}

// ─── Endpoint Table ───────────────────────────────────────────────────────────

type SortKey = 'totalRequests' | 'successRate' | 'avgLatencyMs' | 'p95LatencyMs';

function EndpointTable({
  endpoints,
  recentRequests,
  isVi,
}: {
  endpoints: EndpointStats[];
  recentRequests: RecentApiReq[];
  isVi: boolean;
}) {
  const [sort, setSort] = React.useState<{ key: SortKey; asc: boolean }>({
    key: 'totalRequests',
    asc: false,
  });
  const [selected, setSelected] = React.useState<EndpointStats | null>(null);

  const sorted = React.useMemo(() => {
    return [...endpoints].sort((a, b) => {
      let va: number, vb: number;
      if (sort.key === 'successRate') {
        va = a.totalRequests ? a.successCount / a.totalRequests : 0;
        vb = b.totalRequests ? b.successCount / b.totalRequests : 0;
      } else {
        va = a[sort.key] as number;
        vb = b[sort.key] as number;
      }
      return sort.asc ? va - vb : vb - va;
    });
  }, [endpoints, sort]);

  function toggleSort(key: SortKey) {
    setSort((prev) => ({ key, asc: prev.key === key ? !prev.asc : false }));
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sort.key !== k) return null;
    return sort.asc ? <ChevronUp className="inline h-3 w-3" /> : <ChevronDown className="inline h-3 w-3" />;
  }

  if (endpoints.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {isVi ? 'Chưa có API request nào được ghi nhận.' : 'No API requests recorded yet.'}
      </p>
    );
  }

  return (
    <>
      {selected && (
        <EndpointDetailModal
          ep={selected}
          recentRequests={recentRequests}
          onClose={() => setSelected(null)}
          isVi={isVi}
        />
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="pb-2 pr-3">Method</th>
              <th className="pb-2 pr-3">Endpoint</th>
              <th
                className="cursor-pointer pb-2 pr-3 hover:text-foreground"
                onClick={() => toggleSort('totalRequests')}
              >
                {isVi ? 'Requests' : 'Requests'} <SortIcon k="totalRequests" />
              </th>
              <th
                className="cursor-pointer pb-2 pr-3 hover:text-foreground"
                onClick={() => toggleSort('successRate')}
              >
                {isVi ? 'Thành công' : 'Success'} <SortIcon k="successRate" />
              </th>
              <th
                className="cursor-pointer pb-2 pr-3 hover:text-foreground"
                onClick={() => toggleSort('avgLatencyMs')}
              >
                Avg <SortIcon k="avgLatencyMs" />
              </th>
              <th
                className="cursor-pointer pb-2 pr-3 hover:text-foreground"
                onClick={() => toggleSort('p95LatencyMs')}
              >
                P95 <SortIcon k="p95LatencyMs" />
              </th>
              <th className="pb-2 pr-3">DC</th>
              <th className="pb-2">DR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {sorted.map((ep) => (
              <tr
                key={`${ep.method}-${ep.endpoint}`}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => setSelected(ep)}
              >
                <td className="py-1.5 pr-3">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {ep.method}
                  </Badge>
                </td>
                <td className="py-1.5 pr-3 font-mono text-foreground">{ep.endpoint}</td>
                <td className="py-1.5 pr-3 font-mono font-semibold text-foreground">{ep.totalRequests}</td>
                <td className="py-1.5 pr-3 font-mono">
                  <span className={ep.failureCount > 0 ? 'text-amber-500' : 'text-emerald-500'}>
                    {pct(ep.successCount, ep.totalRequests)}
                  </span>
                </td>
                <td className={`py-1.5 pr-3 font-mono ${latencyColor(ep.avgLatencyMs)}`}>
                  {ep.avgLatencyMs} ms
                </td>
                <td className={`py-1.5 pr-3 font-mono ${latencyColor(ep.p95LatencyMs)}`}>
                  {ep.p95LatencyMs} ms
                </td>
                <td className="py-1.5 pr-3 font-mono text-muted-foreground">{ep.dcRequests || '—'}</td>
                <td className="py-1.5 font-mono text-muted-foreground">{ep.drRequests || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function PortalAnalyticsPage() {
  const { lang } = useLanguage();
  const { pushToast } = useToast();
  const isVi = lang === 'vi';

  const [selectedApp, setSelectedApp]   = React.useState<string>('');
  const [minutes, setMinutes]           = React.useState<number>(60);
  const [data, setData]                 = React.useState<SummaryData | null>(null);
  const [apiData, setApiData]           = React.useState<ApiSummary | null>(null);
  const [loading, setLoading]           = React.useState<boolean>(true);
  const [sendingTest, setSendingTest]   = React.useState<boolean>(false);
  const [hoverIdx, setHoverIdx]         = React.useState<number | null>(null);

  const loadAll = React.useCallback(async () => {
    try {
      const [pageRes, apiRes] = await Promise.allSettled([
        apiClient.getPortalAnalyticsSummary(selectedApp || undefined, minutes),
        apiClient.getApiMonitoringSummary(minutes),
      ]);
      if (pageRes.status === 'fulfilled') setData(pageRes.value);
      if (apiRes.status === 'fulfilled')  setApiData(apiRes.value);
    } catch {
      // keep last snapshot on transient error
    } finally {
      setLoading(false);
    }
  }, [selectedApp, minutes]);

  React.useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => void loadAll(), 5000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const collectEndpoint = React.useMemo(() => {
    const base = getApiBaseUrl();
    return base
      ? `${base}/api/v1/portal-analytics/collect`
      : `${window.location.origin}/api/v1/portal-analytics/collect`;
  }, []);

  const jsSnippet = React.useMemo(
    () => `// Fire-and-forget: khong anh huong toc do portal wifi
export function trackPortal(event, label = '', userId = '') {
  try {
    const sid = sessionStorage.getItem('dcc_sid') || (crypto.randomUUID?.() || String(Math.random()));
    sessionStorage.setItem('dcc_sid', sid);
    const body = JSON.stringify({
      app: 'wifi-portal',
      sessionId: sid,
      userId,
      event, // vd: 'page_view', 'click_connect_wifi', 'submit_voucher'
      page: location.pathname,
      label,
    });
    fetch('${collectEndpoint}', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  } catch {}
}`,
    [collectEndpoint],
  );

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(jsSnippet);
      pushToast({ variant: 'success', title: isVi ? 'Đã copy đoạn mã' : 'Snippet copied' });
    } catch {
      pushToast({ variant: 'error', title: isVi ? 'Không thể copy' : 'Failed to copy' });
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const sid = 'demo-' + Math.random().toString(36).slice(2, 7);
      const app = selectedApp || 'wifi-portal';
      await apiClient.sendPortalAnalyticsTestEvent({ app, sessionId: sid, userId: 'guest-test', event: 'page_view', page: '/portal/login', label: 'Open Portal' });
      await apiClient.sendPortalAnalyticsTestEvent({ app, sessionId: sid, event: 'click_connect_wifi', page: '/portal/login', label: 'Connect WiFi' });
      await loadAll();
      pushToast({ variant: 'success', title: isVi ? 'Đã gửi thử sự kiện' : 'Test event sent' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleClear = async () => {
    await apiClient.clearPortalAnalytics();
    await loadAll();
    pushToast({ variant: 'success', title: isVi ? 'Đã xóa bộ nhớ đệm' : 'Cleared in-memory data' });
  };

  // ─── Timeline chart math ─────────────────────────────────────────────────
  const timeline = data?.timeline ?? [];
  const W = 760, H = 210, pL = 40, pR = 14, pT = 14, pB = 22;
  const iW = W - pL - pR, iH = H - pT - pB;
  const yMax = Math.max(4, ...timeline.map((b) => Math.max(b.visits, b.actions, b.total)));
  const visitCoords  = buildLinePoints(timeline.map((b) => b.visits),  pL, pT, iW, iH, yMax);
  const actionCoords = buildLinePoints(timeline.map((b) => b.actions), pL, pT, iW, iH, yMax);
  const visitLine  = visitCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const actionLine = actionCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const visitArea  = visitCoords.length  ? `${visitCoords[0].x.toFixed(1)},${(pT+iH).toFixed(1)} ${visitLine} ${visitCoords[visitCoords.length-1].x.toFixed(1)},${(pT+iH).toFixed(1)}`  : '';
  const actionArea = actionCoords.length ? `${actionCoords[0].x.toFixed(1)},${(pT+iH).toFixed(1)} ${actionLine} ${actionCoords[actionCoords.length-1].x.toFixed(1)},${(pT+iH).toFixed(1)}` : '';
  const activeHoverIdx = hoverIdx !== null && hoverIdx >= 0 && hoverIdx < timeline.length ? hoverIdx : null;
  const hoveredBucket  = activeHoverIdx !== null ? timeline[activeHoverIdx] : null;
  const hoveredX       = activeHoverIdx !== null && visitCoords[activeHoverIdx] ? visitCoords[activeHoverIdx].x : null;

  // ─── Derived API stats ───────────────────────────────────────────────────
  const successRate = apiData
    ? apiData.totalRequests > 0 ? Math.round((apiData.successCount / apiData.totalRequests) * 100) : 100
    : null;

  const maxEventCount = Math.max(1, ...(data?.topEvents.map((e) => e.count) ?? [1]));
  const maxPageCount  = Math.max(1, ...(data?.topPages.map((p) => p.count) ?? [1]));

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground">
            {isVi ? 'Giám sát Portal Wi-Fi (RAM-only)' : 'Wi-Fi Portal Monitoring (In-Memory)'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Theo dõi API request & hành vi người dùng — không ghi DB, không ảnh hưởng portal.'
              : 'API request & user behaviour tracking — no DB writes, zero portal impact.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={selectedApp} onChange={(e) => setSelectedApp(e.target.value)} aria-label="Filter by app" className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground">
            <option value="">{isVi ? 'Tất cả Portal' : 'All Portals'}</option>
            {(data?.apps ?? []).map((app) => <option key={app} value={app}>{app}</option>)}
          </select>
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Time window" className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground">
            <option value={15}>15m</option>
            <option value={60}>60m</option>
            <option value={360}>6h</option>
          </select>
          <Button variant="outline" size="sm" onClick={handleSendTest} disabled={sendingTest}>
            <Send className="mr-1.5 h-3.5 w-3.5" />
            {isVi ? 'Gửi thử' : 'Send Test'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {isVi ? 'Làm mới' : 'Refresh'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
            {isVi ? 'Xóa RAM' : 'Clear'}
          </Button>
        </div>
      </div>

      {/* ── Section 1: API Monitoring KPIs ── */}
      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isVi ? 'Giám sát API Request' : 'API Request Monitoring'}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <KpiCard icon={<Activity className="h-3.5 w-3.5 text-primary" />} label={isVi ? 'Tổng API request' : 'Total Requests'} value={loading ? '—' : (apiData?.totalRequests ?? 0)} />
          <KpiCard icon={<Users className="h-3.5 w-3.5 text-blue-500" />} label={isVi ? 'Phiên duy nhất' : 'Unique Sessions'} value={loading ? '—' : (apiData?.uniqueSessions ?? 0)} sub={isVi ? 'không tính page view' : 'API sessions only'} />
          <KpiCard icon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />} label={isVi ? 'Tỷ lệ thành công' : 'Success Rate'} value={loading ? '—' : (successRate !== null ? `${successRate}%` : '—')} colored={successRate !== null ? (successRate >= 95 ? 'text-emerald-500' : successRate >= 80 ? 'text-amber-500' : 'text-red-500') : undefined} />
          <KpiCard icon={<AlertCircle className="h-3.5 w-3.5 text-red-500" />} label={isVi ? 'Lỗi' : 'Failed'} value={loading ? '—' : (apiData?.failureCount ?? 0)} colored="text-red-500" />
          <KpiCard icon={<Clock className="h-3.5 w-3.5 text-amber-500" />} label={isVi ? 'TB latency' : 'Avg Latency'} value={loading ? '—' : (apiData ? `${apiData.avgLatencyMs} ms` : '—')} colored={apiData ? latencyColor(apiData.avgLatencyMs) : undefined} />
          <KpiCard icon={<Zap className="h-3.5 w-3.5 text-orange-500" />} label="P95 Latency" value={loading ? '—' : (apiData ? `${apiData.p95LatencyMs} ms` : '—')} colored={apiData ? latencyColor(apiData.p95LatencyMs) : undefined} />
        </div>
      </div>

      {/* ── Section 2: DC / DR distribution ── */}
      {apiData && (apiData.dcRequests > 0 || apiData.drRequests > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xs font-semibold">
              <Server className="h-3.5 w-3.5 text-primary" />
              {isVi ? 'Phân phối DC / DR' : 'DC / DR Traffic Distribution'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <SiteBar label="DC" count={apiData.dcRequests} total={apiData.totalRequests} color="bg-blue-500" />
              <SiteBar label="DR" count={apiData.drRequests} total={apiData.totalRequests} color="bg-purple-500" />
              {apiData.unknownSiteRequests > 0 && (
                <SiteBar label={isVi ? 'Không rõ' : 'Unknown'} count={apiData.unknownSiteRequests} total={apiData.totalRequests} color="bg-muted" />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Section 3: API Endpoint Table ── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-semibold">
            {isVi ? 'Bảng API Endpoint (click để xem chi tiết)' : 'API Endpoints (click for details)'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EndpointTable
            endpoints={apiData?.topEndpoints ?? []}
            recentRequests={apiData?.recentRequests ?? []}
            isVi={isVi}
          />
        </CardContent>
      </Card>

      {/* ── Section 4: Page-View KPIs ── */}
      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isVi ? 'Hành vi người dùng (Page View)' : 'User Behaviour (Page Views)'}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{isVi ? 'Online (5 phút)' : 'Active Users (5m)'}</span>
                <Users className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
                {loading ? '—' : (data?.activeUsers5m ?? 0)}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {isVi ? `${data?.uniqueSessions ?? 0} phiên` : `${data?.uniqueSessions ?? 0} sessions`}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{isVi ? 'Tổng lượt vào' : 'Total Visits'}</span>
                <Eye className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
                {loading ? '—' : (data?.totalVisits ?? 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{isVi ? 'Tổng thao tác' : 'Total Actions'}</span>
                <MousePointerClick className="h-3.5 w-3.5 text-blue-500" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
                {loading ? '—' : (data?.totalActions ?? 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{isVi ? 'Tổng sự kiện' : 'Total Events'}</span>
                <Activity className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
                {loading ? '—' : (data?.totalEvents ?? 0)}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Section 5: Timeline ── */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-xs font-semibold">
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              {isVi ? 'Biểu đồ theo thời gian (30 phút)' : 'Timeline (Last 30m)'}
            </CardTitle>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{isVi ? 'Lượt vào' : 'Visits'}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" />{isVi ? 'Thao tác' : 'Actions'}</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-52 w-full overflow-visible select-none" onMouseMove={(e) => { if (!timeline.length) return; const rect = e.currentTarget.getBoundingClientRect(); const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W; const ratio = Math.max(0, Math.min(1, (relX - pL) / Math.max(1, iW))); setHoverIdx(Math.round(ratio * (timeline.length - 1))); }} onMouseLeave={() => setHoverIdx(null)} role="img" aria-label="Timeline">
              {[0, 0.25, 0.5, 0.75, 1].map((step) => { const y = pT + iH * (1 - step); return (<g key={step}><line x1={pL} y1={y} x2={W - pR} y2={y} className="stroke-border/60" strokeDasharray={step === 0 ? undefined : '3 3'} strokeWidth="1" /><text x={pL - 6} y={y + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">{Math.round(yMax * step)}</text></g>); })}
              {visitArea  && <polygon points={visitArea}  className="fill-emerald-500/15" />}
              {actionArea && <polygon points={actionArea} className="fill-blue-500/15" />}
              {visitLine  && <polyline fill="none" points={visitLine}  className="stroke-emerald-500" strokeWidth="2.2" strokeLinejoin="round" />}
              {actionLine && <polyline fill="none" points={actionLine} className="stroke-blue-500"   strokeWidth="2.2" strokeLinejoin="round" />}
              {hoveredX !== null && activeHoverIdx !== null && (<g><line x1={hoveredX} y1={pT} x2={hoveredX} y2={pT + iH} className="stroke-foreground/40" strokeWidth="1" strokeDasharray="2 2" /><circle cx={visitCoords[activeHoverIdx].x}  cy={visitCoords[activeHoverIdx].y}  r="3.5" className="fill-emerald-500" /><circle cx={actionCoords[activeHoverIdx].x} cy={actionCoords[activeHoverIdx].y} r="3.5" className="fill-blue-500" /></g>)}
              {timeline.length > 0 && (<><text x={pL} y={H - 3} textAnchor="start" className="fill-muted-foreground font-mono text-[10px]">{timeline[0].time}</text>{timeline.length > 2 && <text x={pL + iW / 2} y={H - 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">{timeline[Math.floor(timeline.length / 2)].time}</text>}<text x={W - pR} y={H - 3} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">{timeline[timeline.length - 1].time}</text></>)}
            </svg>
            {hoveredBucket && (<div className="pointer-events-none absolute right-3 top-2 rounded-md border border-border bg-surface/95 px-2.5 py-1.5 font-mono text-[11px] shadow-sm"><div className="text-muted-foreground">{hoveredBucket.time}</div><div className="text-emerald-600 dark:text-emerald-400">{isVi ? 'Lượt vào:' : 'Visits:'} <strong>{hoveredBucket.visits}</strong></div><div className="text-blue-600 dark:text-blue-400">{isVi ? 'Thao tác:' : 'Actions:'} <strong>{hoveredBucket.actions}</strong></div>{hoveredBucket.topAction && <div className="text-foreground">Top: <strong>{hoveredBucket.topAction}</strong></div>}</div>)}
          </div>
        </CardContent>
      </Card>

      {/* ── Section 6: Top Events & Pages ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-xs font-semibold">{isVi ? 'Top Hành động' : 'Top Actions'}</CardTitle></CardHeader>
          <CardContent>
            {data && data.topEvents.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {data.topEvents.map((item) => { const p = Math.round((item.count / maxEventCount) * 100); return (<div key={item.name} className="space-y-1"><div className="flex items-center justify-between"><span className="font-mono text-foreground">{item.name}</span><Badge variant="outline">{item.count}</Badge></div><div className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-blue-500" style={{ width: `${p}%` }} /></div></div>); })}
              </div>
            ) : (<p className="text-xs text-muted-foreground">{isVi ? 'Chưa có dữ liệu.' : 'No events yet.'}</p>)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-xs font-semibold">{isVi ? 'Top Trang' : 'Top Pages'}</CardTitle></CardHeader>
          <CardContent>
            {data && data.topPages.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {data.topPages.map((item) => { const p = Math.round((item.count / maxPageCount) * 100); return (<div key={item.name} className="space-y-1"><div className="flex items-center justify-between"><span className="font-mono text-foreground">{item.name}</span><Badge variant="outline">{item.count}</Badge></div><div className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${p}%` }} /></div></div>); })}
              </div>
            ) : (<p className="text-xs text-muted-foreground">{isVi ? 'Chưa có dữ liệu.' : 'No pages yet.'}</p>)}
          </CardContent>
        </Card>
      </div>

      {/* ── Section 7: Recent Event Stream ── */}
      <Card>
        <CardHeader><CardTitle className="text-xs font-semibold">{isVi ? 'Luồng sự kiện gần nhất' : 'Recent Events'}</CardTitle></CardHeader>
        <CardContent>
          {data && data.recentEvents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-border text-muted-foreground">
                  <tr><th className="pb-2">Time</th><th className="pb-2">Portal</th><th className="pb-2">Session</th><th className="pb-2">Event</th><th className="pb-2">Page</th><th className="pb-2">Label</th></tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {data.recentEvents.map((ev, idx) => (
                    <tr key={`${ev.timestamp}-${idx}`}>
                      <td className="py-1.5 text-muted-foreground">{formatTimeShort(ev.timestamp)}</td>
                      <td className="py-1.5 text-foreground">{ev.app}</td>
                      <td className="py-1.5 text-muted-foreground">{ev.userId || ev.sessionId}</td>
                      <td className="py-1.5 font-semibold text-primary">{ev.event}</td>
                      <td className="py-1.5 text-foreground">{ev.page}</td>
                      <td className="py-1.5 text-muted-foreground">{ev.label || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (<p className="text-xs text-muted-foreground">{isVi ? 'Bấm "Gửi thử" để xem luồng dữ liệu.' : 'Click "Send Test" to populate the stream.'}</p>)}
        </CardContent>
      </Card>

      {/* ── Section 8: Integration Snippet ── */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-semibold">{isVi ? 'Mã nhúng Portal WiFi' : 'WiFi Portal Integration Snippet'}</CardTitle>
          <Button variant="outline" size="sm" onClick={handleCopySnippet}><Copy className="mr-1.5 h-3.5 w-3.5" />Copy</Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-[11px] text-foreground">{jsSnippet}</pre>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Small shared components ──────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  value,
  sub,
  colored,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub?: string;
  colored?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{label}</span>
          {icon}
        </div>
        <div className={`mt-1.5 font-mono text-2xl font-semibold ${colored ?? 'text-foreground'}`}>
          {value}
        </div>
        {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function SiteBar({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const fraction = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="flex min-w-[160px] flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="font-mono text-muted-foreground">{count} ({Math.round(fraction)}%)</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${fraction}%` }} />
      </div>
    </div>
  );
}
