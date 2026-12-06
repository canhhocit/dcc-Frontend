import { useLocation } from 'react-router-dom';
import { LogOut, RefreshCw, User } from 'lucide-react';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage, type TranslationKey } from '@/contexts/LanguageContext';
import { EnvironmentSwitcher } from '@/components/layout/EnvironmentSwitcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PAGE_TITLE_KEYS: Record<string, TranslationKey> = {
  '/': 'title.overview',
  '/dcdr-topology': 'title.dcdrTopology',
  '/servers': 'title.servers',
  '/services': 'title.services',
  '/cicd': 'title.cicd',
  '/cloud-apps': 'title.cloudApps',
  '/monitoring': 'title.monitoring',
  '/argocd': 'title.argocd',
  '/docker': 'title.docker',
  '/containers': 'title.docker',
  '/images': 'title.docker',
  '/storage': 'title.minioStorage',
  '/web-terminal': 'title.webTerminal',
  '/logs': 'title.logs',
  '/logs-viewer': 'nav.logsViewer',
  '/audit': 'title.audit',
  '/settings': 'title.settings',
};

export function TopBar() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const {
    backendState,
    dockerStatus,
    hostname,
    isRefreshing,
    triggerGlobalRefresh,
  } = useAppStatus();

  const titleKey = PAGE_TITLE_KEYS[location.pathname];
  const title = titleKey ? t(titleKey) : 'DevOps Control Center';

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-6">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground">{title}</h1>
        <EnvironmentSwitcher />
        {hostname && (
          <span
            title="Hostname của máy chủ đang chọn"
            className="hidden max-w-[160px] truncate rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground lg:inline"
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
          aria-label={`Trạng thái Backend: ${backendState}`}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              backendState === 'online' && 'bg-emerald-600',
              backendState === 'offline' && 'bg-red-600',
              backendState === 'loading' && 'bg-slate-400',
            )}
            aria-hidden="true"
          />
          <span>
            {t('status.backend')}:{' '}
            {backendState === 'online'
              ? t('status.live')
              : backendState === 'offline'
                ? t('status.offline')
                : t('status.checking')}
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
          aria-label={`Trạng thái Docker: ${dockerStatus?.available ? 'hoạt động' : 'tắt'}`}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              dockerStatus?.available && 'bg-emerald-600',
              dockerStatus && !dockerStatus.available && 'bg-amber-500',
              !dockerStatus && 'bg-slate-400',
            )}
            aria-hidden="true"
          />
          <span>
            {t('status.docker')}:{' '}
            {dockerStatus === null
              ? '...'
              : dockerStatus.available
                ? t('status.live')
                : t('status.offline')}
          </span>
        </Badge>

        <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => void triggerGlobalRefresh()}
          disabled={isRefreshing}
          aria-label={t('common.refreshCurrentPage')}
          title={t('common.refreshCurrentPage')}
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
            aria-hidden="true"
          />
        </Button>

        {user && (
          <>
            <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
            <div className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 font-mono text-[11px] font-medium text-foreground">
              <User className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
              <span>{user.username}</span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={logout}
              aria-label={t('auth.logout')}
              title={t('auth.logout')}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
