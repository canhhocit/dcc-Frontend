import { useLocation } from 'react-router-dom';
import { LogOut, Moon, RefreshCw, Sun, User } from 'lucide-react';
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
  '/audit': 'title.audit',
  '/settings': 'title.settings',
};

export function TopBar() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const {
    backendState,
    dockerStatus,
    hostname,
    resolvedTheme,
    isRefreshing,
    toggleTheme,
    triggerGlobalRefresh,
  } = useAppStatus();

  const titleKey = PAGE_TITLE_KEYS[location.pathname];
  const title = titleKey ? t(titleKey) : 'DevOps Control Center';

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
            {t('status.backend')}: {backendState === 'online' ? t('status.live') : backendState === 'offline' ? t('status.offline') : t('status.checking')}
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
            {t('status.docker')}: {dockerStatus === null ? '...' : dockerStatus.available ? t('status.live') : t('status.offline')}
          </span>
        </Badge>

        <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <Button
          variant="ghost"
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

        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLang}
          className="h-7 px-2 font-mono text-[11px] font-semibold"
          aria-label="Toggle language"
          title={lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
        >
          {lang === 'vi' ? 'VI' : 'EN'}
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

        {user && (
          <>
            <div className="mx-1 h-4 w-px bg-border" aria-hidden="true" />
            <Badge variant="outline" className="gap-1 font-mono text-[11px]">
              <User className="h-3 w-3" aria-hidden="true" />
              <span>{user.username}</span>
            </Badge>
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
