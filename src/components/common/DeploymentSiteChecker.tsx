import * as React from 'react';
import { AlertCircle, Building2, RefreshCw, ShieldAlert, Wifi } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type SiteStatus = 'DC' | 'DR' | null;
type CheckStatus = 'idle' | 'checking' | 'ok' | 'error';

interface CheckResult {
  status: CheckStatus;
  site: SiteStatus;
  latencyMs: number | null;
  timestamp: Date | null;
  errorMsg?: string;
  isCached?: boolean;
}

interface HealthCheck {
  success: boolean;
  site: SiteStatus;
  latencyMs: number | null;
  timestamp: Date;
}

const REFRESH_INTERVAL_MS = 45_000;
const CACHE_TTL_MS = 10_000;
const MAX_HISTORY = 10;

let lastCheckTime = 0;
let cachedResult: CheckResult | null = null;

async function checkSite(): Promise<CheckResult> {
  const now = Date.now();

  // Return cached result if still fresh
  if (cachedResult && (now - lastCheckTime) < CACHE_TTL_MS) {
    return { ...cachedResult, isCached: true };
  }

  const startTime = performance.now();

  try {
    const response = await fetch('/api/v1/system/portal-site', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });

    const latencyMs = Math.round(performance.now() - startTime);

    if (!response.ok) {
      const errorText = await response.text();
      return {
        status: 'error',
        site: null,
        latencyMs: null,
        timestamp: new Date(),
        errorMsg: `HTTP ${response.status}: ${errorText}`,
      };
    }

    const apiResponse = await response.json();

    // Backend returns ApiResponse<Map<String, Object>>
    // Structure: { success: true, data: { site: "DC"/"DR", latencyMs: 123, ... } }
    if (!apiResponse.success || !apiResponse.data) {
      return {
        status: 'error',
        site: null,
        latencyMs: null,
        timestamp: new Date(),
        errorMsg: apiResponse.error?.message || 'Invalid response format',
      };
    }

    const data = apiResponse.data;

    // Check if portal returned error
    if (data.error) {
      return {
        status: 'error',
        site: null,
        latencyMs: data.latencyMs || null,
        timestamp: new Date(),
        errorMsg: data.error,
      };
    }

    const site = data.site === 'DC' ? 'DC' : data.site === 'DR' ? 'DR' : null;

    const result: CheckResult = {
      status: 'ok',
      site,
      latencyMs: data.latencyMs || latencyMs,
      timestamp: new Date(),
      isCached: data.cached || false,
    };

    lastCheckTime = now;
    cachedResult = result;
    return result;
  } catch (error) {
    return {
      status: 'error',
      site: null,
      latencyMs: null,
      timestamp: new Date(),
      errorMsg: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export function DeploymentSiteChecker() {
  const [state, setState] = React.useState<CheckResult>({
    status: 'idle',
    site: null,
    latencyMs: null,
    timestamp: null,
  });
  const [healthHistory, setHealthHistory] = React.useState<HealthCheck[]>([]);

  const refresh = React.useCallback(() => {
    setState(s => ({ ...s, status: 'checking' }));
    checkSite().then(result => {
      setState(result);

      // Update health history
      setHealthHistory(prev => {
        const newCheck: HealthCheck = {
          success: result.status === 'ok',
          site: result.site,
          latencyMs: result.latencyMs,
          timestamp: new Date(),
        };
        return [newCheck, ...prev].slice(0, MAX_HISTORY);
      });
    });
  }, []);

  React.useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const getLatencyColor = (ms: number | null): string => {
    if (ms === null) return 'text-muted-foreground';
    if (ms < 100) return 'text-emerald-600';
    if (ms < 300) return 'text-amber-600';
    return 'text-red-600';
  };

  const getBgColor = (ms: number | null): string => {
    if (ms === null) return 'bg-muted';
    if (ms < 100) return 'bg-emerald-50';
    if (ms < 300) return 'bg-amber-50';
    return 'bg-red-50';
  };

  const successRate = healthHistory.length > 0
    ? Math.round((healthHistory.filter(h => h.success).length / healthHistory.length) * 100)
    : 0;

  return (
    <Card>
      {/* Header */}
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Wifi className="h-5 w-5 text-primary" />
            {state.status === 'checking' && (
              <span className="absolute -top-1 -right-1 h-3 w-3 bg-amber-500 rounded-full animate-pulse" />
            )}
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">Portal WiFi Deployment Site</CardTitle>
            <p className="text-xs text-muted-foreground">Real-time endpoint monitoring</p>
          </div>
        </div>
        <button
          onClick={refresh}
          disabled={state.status === 'checking'}
          className="rounded-md p-1.5 hover:bg-accent disabled:opacity-50 transition-colors"
          title="Refresh now"
        >
          <RefreshCw className={`h-4 w-4 text-muted-foreground ${state.status === 'checking' ? 'animate-spin' : ''}`} />
        </button>
      </CardHeader>

      {/* Main Status Display */}
      <CardContent className="space-y-4">
        <div className={cn(
          'relative min-h-[128px] rounded-lg border p-4 flex items-center transition-colors',
          state.status === 'ok' && state.latencyMs !== null ? getBgColor(state.latencyMs) : 'bg-muted'
        )}>
          {state.status === 'checking' ? (
            <div className="flex items-center gap-3 w-full">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <RefreshCw className="h-6 w-6 text-muted-foreground animate-spin" />
              </div>
              <div>
                <div className="text-lg font-semibold">Checking...</div>
                <div className="text-sm text-muted-foreground">Fetching deployment site</div>
              </div>
            </div>
          ) : state.status === 'error' ? (
            <div className="flex items-center gap-3 w-full">
              <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg font-semibold text-red-900">Connection Error</div>
                <div className="text-sm text-red-700 truncate">{state.errorMsg}</div>
              </div>
            </div>
          ) : state.site === 'DC' ? (
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center ring-2 ring-blue-500">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold">Data Center</div>
                  <div className="text-sm text-blue-600">Primary production site</div>
                </div>
              </div>

              {state.latencyMs !== null && (
                <div className="flex flex-col items-end">
                  <span className="text-xs text-muted-foreground">Latency</span>
                  <span className={cn('text-2xl font-mono font-bold', getLatencyColor(state.latencyMs))}>
                    {state.latencyMs}
                    <span className="text-sm ml-1">ms</span>
                  </span>
                </div>
              )}
            </div>
          ) : state.site === 'DR' ? (
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-orange-100 flex items-center justify-center ring-2 ring-orange-500 animate-pulse">
                  <ShieldAlert className="h-6 w-6 text-orange-600" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-900">Disaster Recovery</div>
                  <div className="text-sm text-orange-600">Failover site active</div>
                </div>
              </div>

              {state.latencyMs !== null && (
                <div className="flex flex-col items-end">
                  <span className="text-xs text-muted-foreground">Latency</span>
                  <span className={cn('text-2xl font-mono font-bold', getLatencyColor(state.latencyMs))}>
                    {state.latencyMs}
                    <span className="text-sm ml-1">ms</span>
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 w-full">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <div className="text-lg font-semibold">Unknown Site</div>
                <div className="text-sm text-muted-foreground">Could not determine deployment location</div>
              </div>
            </div>
          )}

          {/* Status badges */}
          <div className="absolute top-2 right-2 flex gap-2">
            {state.isCached && (
              <Badge variant="default" className="text-[10px] font-mono">CACHED</Badge>
            )}
          </div>
        </div>

        {/* Health History */}
        {healthHistory.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Health History (last {MAX_HISTORY} checks)</span>
              <span className="font-medium">
                Success Rate: <span className={successRate >= 90 ? 'text-emerald-600' : successRate >= 70 ? 'text-amber-600' : 'text-red-600'}>
                  {successRate}%
                </span>
              </span>
            </div>
            <div className="flex gap-1 h-8">
              {healthHistory.map((check, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex-1 rounded transition-colors',
                    check.success
                      ? check.latencyMs !== null && check.latencyMs < 100
                        ? 'bg-emerald-500 hover:bg-emerald-600'
                        : check.latencyMs !== null && check.latencyMs < 300
                        ? 'bg-amber-500 hover:bg-amber-600'
                        : 'bg-red-500 hover:bg-red-600'
                      : 'bg-red-200 hover:bg-red-300'
                  )}
                  title={`${check.site || 'Unknown'} - ${check.latencyMs !== null ? check.latencyMs + 'ms' : 'N/A'} - ${check.timestamp.toLocaleTimeString()}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Footer info */}
        {state.timestamp && (
          <div className="text-xs text-muted-foreground text-center">
            Last updated: {state.timestamp.toLocaleTimeString()} • Auto-refresh every {REFRESH_INTERVAL_MS / 1000}s
          </div>
        )}
      </CardContent>
    </Card>
  );
}
