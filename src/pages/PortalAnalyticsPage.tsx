import * as React from 'react';
import {
  Activity,
  Copy,
  Eye,
  MousePointerClick,
  RefreshCw,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient, getApiBaseUrl } from '@/lib/api-client';
import { formatTimeShort } from '@/lib/utils';

type SummaryData = Awaited<ReturnType<typeof apiClient.getPortalAnalyticsSummary>>;

function buildLinePoints(
  values: number[],
  padL: number,
  padT: number,
  innerW: number,
  innerH: number,
  yMax: number,
): Array<{ x: number; y: number; v: number }> {
  const safeMax = Math.max(1, yMax);
  return values.map((v, idx) => {
    const x =
      values.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (values.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(v, safeMax));
    const y = padT + innerH - (clamped / safeMax) * innerH;
    return { x, y, v };
  });
}

export function PortalAnalyticsPage() {
  const { lang } = useLanguage();
  const { pushToast } = useToast();
  const isVi = lang === 'vi';

  const [selectedApp, setSelectedApp] = React.useState<string>('');
  const [minutes, setMinutes] = React.useState<number>(60);
  const [data, setData] = React.useState<SummaryData | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [sendingTest, setSendingTest] = React.useState<boolean>(false);
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const loadSummary = React.useCallback(async () => {
    try {
      const res = await apiClient.getPortalAnalyticsSummary(
        selectedApp || undefined,
        minutes,
      );
      setData(res);
    } catch {
      // Keep last snapshot if transient error
    } finally {
      setLoading(false);
    }
  }, [selectedApp, minutes]);

  React.useEffect(() => {
    void loadSummary();
    const timer = window.setInterval(() => {
      void loadSummary();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadSummary]);

  const collectEndpoint = React.useMemo(() => {
    const base = getApiBaseUrl();
    if (base) return `${base}/api/v1/portal-analytics/collect`;
    return `${window.location.origin}/api/v1/portal-analytics/collect`;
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
    if (navigator.sendBeacon) {
      navigator.sendBeacon('${collectEndpoint}', new Blob([body], { type: 'application/json' }));
    } else {
      fetch('${collectEndpoint}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  } catch {}
}

// Goi them ham nay khi portal goi API (vd: trackApiCall('POST', '/api/wifi/connect'))
export function trackApiCall(method, apiPath) {
  return trackPortal('api_call', method.toUpperCase() + ' ' + apiPath);
}`,
    [collectEndpoint],
  );

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(jsSnippet);
      pushToast({
        variant: 'success',
        title: isVi ? 'Đã copy đoạn mã tích hợp' : 'Integration snippet copied',
      });
    } catch {
      pushToast({
        variant: 'error',
        title: isVi ? 'Không thể copy tự động' : 'Failed to copy snippet',
      });
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const sid = 'demo-' + Math.random().toString(36).slice(2, 7);
      const appName = selectedApp || 'wifi-portal';
      await apiClient.sendPortalAnalyticsTestEvent({
        app: appName,
        sessionId: sid,
        userId: 'guest-test',
        event: 'page_view',
        page: '/portal/login',
        label: 'Open Portal',
      });
      await apiClient.sendPortalAnalyticsTestEvent({
        app: appName,
        sessionId: sid,
        userId: 'guest-test',
        event: 'click_connect_wifi',
        page: '/portal/login',
        label: 'Connect WiFi',
      });
      await loadSummary();
      pushToast({
        variant: 'success',
        title: isVi ? 'Đã gửi thử 1 lượt vào + 1 lượt thao tác' : 'Sent 1 visit + 1 action test',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleClear = async () => {
    await apiClient.clearPortalAnalytics();
    await loadSummary();
    pushToast({
      variant: 'success',
      title: isVi ? 'Đã xóa bộ nhớ đệm thống kê' : 'Cleared in-memory analytics',
    });
  };

  const timeline = data?.timeline ?? [];
  const width = 760;
  const height = 210;
  const padL = 40;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const yMax = Math.max(
    4,
    ...timeline.map((b) => Math.max(b.visits, b.actions, b.total)),
  );
  const visitCoords = buildLinePoints(
    timeline.map((b) => b.visits),
    padL,
    padT,
    innerW,
    innerH,
    yMax,
  );
  const actionCoords = buildLinePoints(
    timeline.map((b) => b.actions),
    padL,
    padT,
    innerW,
    innerH,
    yMax,
  );

  const visitLine = visitCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const actionLine = actionCoords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const visitArea =
    visitCoords.length > 0
      ? `${visitCoords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ${visitLine} ${visitCoords[
          visitCoords.length - 1
        ].x.toFixed(1)},${(padT + innerH).toFixed(1)}`
      : '';
  const actionArea =
    actionCoords.length > 0
      ? `${actionCoords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ${actionLine} ${actionCoords[
          actionCoords.length - 1
        ].x.toFixed(1)},${(padT + innerH).toFixed(1)}`
      : '';

  const activeHoverIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < timeline.length ? hoverIdx : null;
  const hoveredBucket = activeHoverIdx !== null ? timeline[activeHoverIdx] : null;
  const hoveredX =
    activeHoverIdx !== null && visitCoords[activeHoverIdx]
      ? visitCoords[activeHoverIdx].x
      : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (timeline.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / Math.max(1, innerW)));
    setHoverIdx(Math.round(ratio * (timeline.length - 1)));
  };

  const maxEventCount = Math.max(1, ...(data?.topEvents.map((e) => e.count) ?? [1]));
  const maxPageCount = Math.max(1, ...(data?.topPages.map((p) => p.count) ?? [1]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground">
            {isVi
              ? 'Hành vi Người dùng Portal (RAM-only, không lưu DB)'
              : 'Portal Behavior Analytics (In-Memory)'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Theo dõi số lượt vào, số lượt thao tác & hành động cụ thể theo từng phút để kiểm thử tải — không ghi DB, không ảnh hưởng server portal.'
              : 'Track visits, interactions & specific user actions per minute for load testing without DB writes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedApp}
            onChange={(e) => setSelectedApp(e.target.value)}
            aria-label="Filter by portal app"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value="">{isVi ? 'Tất cả Portal' : 'All Portals'}</option>
            {(data?.apps ?? []).map((app) => (
              <option key={app} value={app}>
                {app}
              </option>
            ))}
          </select>

          <select
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            aria-label="Time window"
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-foreground"
          >
            <option value={15}>15m</option>
            <option value={60}>60m</option>
            <option value={360}>6h</option>
          </select>

          <Button variant="outline" size="sm" onClick={handleSendTest} disabled={sendingTest}>
            <Send className="mr-1.5 h-3.5 w-3.5" />
            {isVi ? 'Gửi thử' : 'Send Test'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadSummary()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {isVi ? 'Làm mới' : 'Refresh'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
            {isVi ? 'Xóa RAM' : 'Clear'}
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{isVi ? 'Người online (5 phút)' : 'Active Users (5m)'}</span>
              <Users className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.activeUsers5m ?? 0)}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {isVi ? `${data?.uniqueSessions ?? 0} phiên trong khung giờ` : `${data?.uniqueSessions ?? 0} sessions in window`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{isVi ? 'Tổng lượt vào (page_view)' : 'Total Visits'}</span>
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
              <span>{isVi ? 'Tổng lượt thao tác (Actions)' : 'Total Actions'}</span>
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
              <span>{isVi ? 'Tổng sự kiện (RAM)' : 'Total Events'}</span>
              <Activity className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.totalEvents ?? 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grafana-style Visits & Actions Timeline */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-xs font-semibold">
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              <span>
                {isVi
                  ? 'Biểu đồ Lượt vào & Lượt thao tác theo thời gian (30 phút gần nhất)'
                  : 'Portal Visits & Actions Over Time (Last 30m)'}
              </span>
            </CardTitle>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {isVi
                ? 'Rê chuột vào biểu đồ để xem chính xác số lượt vào, lượt thao tác và hành động nhiều nhất ở từng phút'
                : 'Hover to inspect exact visits, actions, and top feature used per minute'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span>{isVi ? 'Lượt vào (page_view)' : 'Visits'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
              <span>{isVi ? 'Lượt thao tác (Actions)' : 'Actions'}</span>
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-52 w-full overflow-visible select-none"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverIdx(null)}
              role="img"
              aria-label="Portal visits and actions time series"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = padT + innerH * (1 - step);
                return (
                  <g key={step}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      className="stroke-border/60"
                      strokeDasharray={step === 0 ? undefined : '3 3'}
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-muted-foreground font-mono text-[10px]"
                    >
                      {Math.round(yMax * step)}
                    </text>
                  </g>
                );
              })}

              {visitArea && <polygon points={visitArea} className="fill-emerald-500/15" />}
              {actionArea && <polygon points={actionArea} className="fill-blue-500/15" />}
              {visitLine && (
                <polyline
                  fill="none"
                  points={visitLine}
                  className="stroke-emerald-500"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              )}
              {actionLine && (
                <polyline
                  fill="none"
                  points={actionLine}
                  className="stroke-blue-500"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              )}

              {hoveredX !== null && activeHoverIdx !== null && (
                <g>
                  <line
                    x1={hoveredX}
                    y1={padT}
                    x2={hoveredX}
                    y2={padT + innerH}
                    className="stroke-foreground/40"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={visitCoords[activeHoverIdx].x}
                    cy={visitCoords[activeHoverIdx].y}
                    r="3.5"
                    className="fill-emerald-500"
                  />
                  <circle
                    cx={actionCoords[activeHoverIdx].x}
                    cy={actionCoords[activeHoverIdx].y}
                    r="3.5"
                    className="fill-blue-500"
                  />
                </g>
              )}

              {timeline.length > 0 && (
                <>
                  <text x={padL} y={height - 3} textAnchor="start" className="fill-muted-foreground font-mono text-[10px]">
                    {timeline[0].time}
                  </text>
                  {timeline.length > 2 && (
                    <text x={padL + innerW / 2} y={height - 3} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">
                      {timeline[Math.floor(timeline.length / 2)].time}
                    </text>
                  )}
                  <text x={width - padR} y={height - 3} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">
                    {timeline[timeline.length - 1].time}
                  </text>
                </>
              )}
            </svg>

            {hoveredBucket && (
              <div className="pointer-events-none absolute right-3 top-2 rounded-md border border-border bg-surface/95 px-2.5 py-1.5 font-mono text-[11px] shadow-sm">
                <div className="text-muted-foreground">{hoveredBucket.time}</div>
                <div className="text-emerald-600 dark:text-emerald-400">
                  {isVi ? 'Lượt vào:' : 'Visits:'} <strong>{hoveredBucket.visits}</strong>
                </div>
                <div className="text-blue-600 dark:text-blue-400">
                  {isVi ? 'Thao tác:' : 'Actions:'} <strong>{hoveredBucket.actions}</strong>
                </div>
                {hoveredBucket.topAction && (
                  <div className="text-foreground">
                    Top: <strong>{hoveredBucket.topAction}</strong>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Top Events & Top Pages with bars */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold">
              {isVi ? 'Thao tác cái gì (Top Hành động / Tính năng)' : 'What Users Did (Top Actions)'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data && data.topEvents.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {data.topEvents.map((item) => {
                  const pct = Math.round((item.count / maxEventCount) * 100);
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-foreground">{item.name}</span>
                        <Badge variant="outline">{item.count}</Badge>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {isVi ? 'Chưa có lượt thao tác nào trong bộ nhớ.' : 'No events recorded yet.'}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold">
              {isVi ? 'Top Trang được truy cập' : 'Top Pages Visited'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data && data.topPages.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {data.topPages.map((item) => {
                  const pct = Math.round((item.count / maxPageCount) * 100);
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-foreground">{item.name}</span>
                        <Badge variant="outline">{item.count}</Badge>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {isVi ? 'Chưa có trang nào được ghi nhận.' : 'No pages recorded yet.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Events Stream */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-semibold">
            {isVi ? 'Luồng thao tác gần nhất (RAM Buffer)' : 'Recent Interactions (In-Memory Buffer)'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data && data.recentEvents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="pb-2">Time</th>
                    <th className="pb-2">Portal</th>
                    <th className="pb-2">User / Session</th>
                    <th className="pb-2">Event</th>
                    <th className="pb-2">Page</th>
                    <th className="pb-2">Label</th>
                  </tr>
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
          ) : (
            <p className="text-xs text-muted-foreground">
              {isVi
                ? 'Bấm "Gửi thử" hoặc gắn đoạn mã bên dưới vào trang portal wifi để xem realtime.'
                : 'Click "Send Test" or embed the snippet below into your wifi portal.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Integration Snippet */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-semibold">
            {isVi
              ? 'Mã nhúng nhanh vào Portal WiFi (Fire-and-forget, không ảnh hưởng server portal)'
              : 'WiFi Portal Integration Snippet (Fire-and-forget)'}
          </CardTitle>
          <Button variant="outline" size="sm" onClick={handleCopySnippet}>
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Copy
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-3 font-mono text-[11px] text-foreground">
            {jsSnippet}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
