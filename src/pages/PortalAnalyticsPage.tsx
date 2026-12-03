import * as React from 'react';
import {
  Activity,
  Copy,
  Layers,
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

export function PortalAnalyticsPage() {
  const { lang } = useLanguage();
  const { pushToast } = useToast();
  const isVi = lang === 'vi';

  const [selectedApp, setSelectedApp] = React.useState<string>('');
  const [minutes, setMinutes] = React.useState<number>(60);
  const [data, setData] = React.useState<SummaryData | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [sendingTest, setSendingTest] = React.useState<boolean>(false);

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
    () => `// Fire-and-forget: khong anh huong toc do portal dich
export function trackPortal(event, label = '', userId = '') {
  try {
    const sid = sessionStorage.getItem('dcc_sid') || (crypto.randomUUID?.() || String(Math.random()));
    sessionStorage.setItem('dcc_sid', sid);
    const body = JSON.stringify({
      app: 'wifi-portal',
      sessionId: sid,
      userId,
      event,
      page: location.pathname,
      label,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('${collectEndpoint}', new Blob([body], { type: 'application/json' }));
    } else {
      fetch('${collectEndpoint}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  } catch {}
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
      await apiClient.sendPortalAnalyticsTestEvent({
        app: selectedApp || 'wifi-portal',
        sessionId: 'demo-' + Math.random().toString(36).slice(2, 7),
        userId: 'guest-test',
        event: 'click_connect_wifi',
        page: '/portal/login',
        label: 'Test Button',
      });
      await loadSummary();
      pushToast({
        variant: 'success',
        title: isVi ? 'Đã gửi sự kiện thử nghiệm (RAM only)' : 'Test event recorded (RAM only)',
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

  const maxBucket = Math.max(
    1,
    ...(data?.timeline.map((b) => b.count) ?? [1]),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground">
            {isVi ? 'Hành vi Người dùng Portal (RAM-only, không lưu DB)' : 'Portal Behavior Analytics (In-Memory)'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Theo dõi số người online, lượt xem trang & nút bấm theo thời gian thực — không ghi DB, không ảnh hưởng server portal.'
              : 'Track active users, page views & feature clicks in memory without touching DB or impacting target portals.'}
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
            {isVi ? 'Gửi thử 1 lượt' : 'Send Test'}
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
              <span>{isVi ? 'Đang hoạt động (5 phút)' : 'Active Users (5m)'}</span>
              <Users className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.activeUsers5m ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{isVi ? 'Tổng phiên truy cập' : 'Unique Sessions'}</span>
              <Activity className="h-3.5 w-3.5 text-blue-500" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.uniqueSessions ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{isVi ? 'Tổng lượt thao tác' : 'Total Interactions'}</span>
              <MousePointerClick className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.totalEvents ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{isVi ? 'Portal đang theo dõi' : 'Tracked Portals'}</span>
              <Layers className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold text-foreground">
              {loading ? '—' : (data?.apps.length ?? 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Timeline Bar Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-semibold">
            {isVi ? 'Lượt thao tác theo từng phút (30 phút gần nhất)' : 'Interactions per Minute (Last 30m)'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-36 items-end gap-1 border-b border-border pb-1">
            {(data?.timeline ?? []).map((b) => {
              const pct = Math.max(4, Math.round((b.count / maxBucket) * 100));
              return (
                <div
                  key={b.time}
                  title={`${b.time}: ${b.count}`}
                  className="group relative flex flex-1 flex-col items-center justify-end h-full"
                >
                  <div
                    style={{ height: `${b.count === 0 ? 3 : pct}%` }}
                    className={`w-full rounded-t transition-all ${
                      b.count > 0 ? 'bg-primary/80 group-hover:bg-primary' : 'bg-muted'
                    }`}
                  />
                </div>
              );
            })}
          </div>
          {data && data.timeline.length > 0 && (
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>{data.timeline[0].time}</span>
              <span>{data.timeline[Math.floor(data.timeline.length / 2)].time}</span>
              <span>{data.timeline[data.timeline.length - 1].time}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Events & Top Pages */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-xs font-semibold">
              {isVi ? 'Top Hành động / Tính năng được dùng' : 'Top Actions Used'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data && data.topEvents.length > 0 ? (
              <div className="space-y-2 text-xs">
                {data.topEvents.map((item) => (
                  <div key={item.name} className="flex items-center justify-between border-b border-border/50 pb-1.5">
                    <span className="font-mono text-foreground">{item.name}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))}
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
              <div className="space-y-2 text-xs">
                {data.topPages.map((item) => (
                  <div key={item.name} className="flex items-center justify-between border-b border-border/50 pb-1.5">
                    <span className="font-mono text-foreground">{item.name}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))}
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
              {isVi ? 'Bấm "Gửi thử 1 lượt" hoặc gắn đoạn mã bên dưới vào trang portal để xem realtime.' : 'Click "Send Test" or embed the snippet below into your portal.'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Integration Snippet */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-xs font-semibold">
            {isVi ? 'Mã nhúng nhanh vào Portal (Fire-and-forget, không ảnh hưởng server portal)' : 'Portal Integration Snippet (Fire-and-forget)'}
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
