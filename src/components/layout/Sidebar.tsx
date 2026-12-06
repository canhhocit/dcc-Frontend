import { NavLink } from 'react-router-dom';
import {
  Activity,
  Cloud,
  Container,
  Cpu,
  FileText,
  GitBranch,
  GitMerge,
  HardDrive,
  MousePointerClick,
  Network,
  ScrollText,
  Server,
  Settings,
  Terminal,
  TerminalSquare,
} from 'lucide-react';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useLanguage, type TranslationKey } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

const NAV_ITEMS: ReadonlyArray<{
  to: string;
  labelKey: TranslationKey;
  icon: typeof Activity;
  end: boolean;
}> = [
  { to: '/', labelKey: 'nav.overview', icon: Activity, end: true },
  { to: '/dcdr-topology', labelKey: 'nav.dcdrTopology', icon: Network, end: false },
  { to: '/servers', labelKey: 'nav.servers', icon: Server, end: false },
  { to: '/services', labelKey: 'nav.services', icon: Cpu, end: false },
  { to: '/cicd', labelKey: 'nav.cicd', icon: GitBranch, end: false },
  { to: '/cloud-apps', labelKey: 'nav.cloudApps', icon: Cloud, end: false },
  { to: '/portal-analytics', labelKey: 'nav.portalAnalytics', icon: MousePointerClick, end: false },
  { to: '/argocd', labelKey: 'nav.argocd', icon: GitMerge, end: false },
  { to: '/docker', labelKey: 'nav.docker', icon: Container, end: false },
  { to: '/storage', labelKey: 'nav.minioStorage', icon: HardDrive, end: false },
  { to: '/web-terminal', labelKey: 'nav.webTerminal', icon: TerminalSquare, end: false },
  { to: '/logs', labelKey: 'nav.logs', icon: ScrollText, end: false },
  { to: '/logs-viewer', labelKey: 'nav.logsViewer', icon: FileText, end: false },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings, end: false },
];

export function Sidebar() {
  const { health, dockerStatus } = useAppStatus();
  const { t } = useLanguage();

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-surface">
      <div className="flex h-12 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-6 w-6 items-center justify-center rounded border border-border bg-surface-elevated text-primary">
          <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold tracking-tight text-foreground">
            DevOps Control
          </p>
          <p className="truncate font-mono text-[10px] text-muted-foreground">{t('brand.subtitle')}</p>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.to === '/docker' && dockerStatus?.available
              ? dockerStatus.containersRunning
              : null;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(item.labelKey)}</span>
              </span>
              {badgeCount !== null && (
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border px-3.5 py-2.5">
        <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span>DCC {health?.version ? `v${health.version}` : 'v0.1.0'}</span>
          <span>127.0.0.1</span>
        </div>
      </div>
    </aside>
  );
}
