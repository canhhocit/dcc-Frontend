import * as React from 'react';
import { RefreshCw, Wifi } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface SiteStatus {
  site: 'DC' | 'DR' | 'unknown';
  latencyMs: number | null;
  status: 'ok' | 'error' | 'checking';
  checkedAt: Date | null;
  errorMsg?: string;
}

const PORTAL_URL = 'https://wifi-haiphong-uat.duckdns.org/portal';
const REFRESH_INTERVAL_MS = 15_000;

async function checkSite(): Promise<SiteStatus> {
  const t0 = Date.now();
  try {
    const res = await fetch('/api/v1/system/portal-site', {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    const latencyMs = Date.now() - t0;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json() as { data?: { site?: string; reachable?: boolean; error?: string } };
    const data = json.data ?? {};
    if (!data.reachable) throw new Error(data.error ?? 'Portal không phản hồi');
    const site = (data.site === 'DC' || data.site === 'DR' ? data.site : 'unknown') as SiteStatus['site'];
    return { site, latencyMs, status: 'ok', checkedAt: new Date() };
  } catch (err: unknown) {
    return {
      site: 'unknown',
      latencyMs: null,
      status: 'error',
      checkedAt: new Date(),
      errorMsg: err instanceof Error ? err.message : String(err),
    };
  }
}

export function DeploymentSiteChecker() {
  const [state, setState] = React.useState<SiteStatus>({
    site: 'unknown',
    latencyMs: null,
    status: 'checking',
    checkedAt: null,
  });

  const refresh = React.useCallback(() => {
    setState(s => ({ ...s, status: 'checking' }));
    checkSite().then(setState);
  }, []);

  React.useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const siteBadge = () => {
    if (state.status === 'checking') {
      return (
        <Badge variant="muted" className="text-sm px-3 py-1 gap-1.5">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          Đang kiểm tra...
        </Badge>
      );
    }
    if (state.status === 'error') {
      return (
        <Badge variant="destructive" className="text-sm px-3 py-1">
          Lỗi kết nối
        </Badge>
      );
    }
    if (state.site === 'DC') {
      return (
        <Badge className="text-sm px-3 py-1 bg-blue-600 hover:bg-blue-600 text-white">
          🏢 DC — Trung tâm dữ liệu chính
        </Badge>
      );
    }
    if (state.site === 'DR') {
      return (
        <Badge className="text-sm px-3 py-1 bg-orange-500 hover:bg-orange-500 text-white">
          🔄 DR — Trung tâm dự phòng
        </Badge>
      );
    }
    return (
      <Badge variant="muted" className="text-sm px-3 py-1">
        ❓ Chưa xác định (site-info.json chưa có)
      </Badge>
    );
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border p-4 bg-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Wifi className="h-4 w-4" />
          Portal WiFi đang chạy tại
        </div>
        <button
          onClick={refresh}
          disabled={state.status === 'checking'}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Kiểm tra lại"
        >
          <RefreshCw className={`h-4 w-4 ${state.status === 'checking' ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex items-center gap-3">
        {siteBadge()}
        {state.latencyMs !== null && (
          <span className="text-xs text-muted-foreground">
            {state.latencyMs} ms
          </span>
        )}
      </div>

      {state.status === 'error' && state.errorMsg && (
        <p className="text-xs text-destructive">{state.errorMsg}</p>
      )}

      {state.checkedAt && (
        <p className="text-xs text-muted-foreground">
          Kiểm tra lần cuối: {state.checkedAt.toLocaleTimeString('vi-VN')}
          {' · '}tự động mỗi {REFRESH_INTERVAL_MS / 1000}s
        </p>
      )}

      <p className="text-xs text-muted-foreground/70">
        {PORTAL_URL}
      </p>
    </div>
  );
}
