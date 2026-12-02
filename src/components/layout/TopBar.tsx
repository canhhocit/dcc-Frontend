import { useLocation } from 'react-router-dom';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { EnvironmentSwitcher } from '@/components/layout/EnvironmentSwitcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PAGE_TITLES: Record<string, string> = {
  '/': 'System Overview',
  '/servers': 'Servers',
  '/services': 'VM Services & Journalctl',
  '/cicd': 'CI/CD & Deploy Monitors',
  '/argocd': 'ArgoCD GitOps',
  '/docker': 'Docker Management',
  '/containers': 'Docker Management',
  '/images': 'Docker Management',
  '/logs': 'Log Viewer',
  '/audit': 'Audit History',
  '/settings': 'Settings & Integrations',
};

export function TopBar() {
  const location = useLocation();
  const {
    backendState,
    dockerStatus,
    hostname,
    resolvedTheme,
    isRefreshing,
    toggleTheme,
    triggerGlobalRefresh,
  } = useAppStatus();

  const title = PAGE_TITLES[location.pathname] ?? 'DevOps Control Center';

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-5">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">{title}</h1>
        <EnvironmentSwitcher />
        {hostname && (
          <span
            title="Resolved hostname of active environment"
            className="hidden truncate max-w-[160px] font-mono text-[11px] text-muted-foreground lg:inline"
          >
            {hostname}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Badge
          variant={
            backendState === 'online'
              ? 'success'
              : backendState === 'offline'
                ? 'destructive'
                : 'muted'
          }
          aria-label={`Backend status: ${backendState}`}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              backendState === 'online' && 'bg-emerald-500',
              backendState === 'offline' && 'bg-red-500',
              backendState === 'loading' && 'bg-muted-foreground',
            )}
            aria-hidden="true"
          />
          <span>
            Backend: {backendState === 'online' ? 'Live' : backendState === 'offline' ? 'Offline' : 'Checking'}
          </span>
        </Badge>

        <Badge
          variant={
            dockerStatus === null
              ? 'muted'
              : dockerStatus.available
                ? 'success'
                : 'warning'
          }
          aria-label={`Docker status: ${dockerStatus?.available ? 'live' : 'offline'}`}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              dockerStatus?.available && 'bg-emerald-500',
              dockerStatus && !dockerStatus.available && 'bg-amber-500',
              !dockerStatus && 'bg-muted-foreground',
            )}
            aria-hidden="true"
          />
          <span>
            Docker: {dockerStatus === null ? 'Unknown' : dockerStatus.available ? 'Live' : 'Offline'}
          </span>
        </Badge>

        <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => void triggerGlobalRefresh()}
          disabled={isRefreshing}
          aria-label="Refresh status and active view"
          title="Refresh"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
            aria-hidden="true"
          />
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => void toggleTheme()}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </Button>
      </div>
    </header>
  );
}
