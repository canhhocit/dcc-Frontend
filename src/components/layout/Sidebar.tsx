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

const NAV_GROUPS: ReadonlyArray<{
  heading: string;
  items: ReadonlyArray<{
    to: string;
    labelKey: TranslationKey;
    icon: typeof Activity;
    end: boolean;
  }>;
}> = [
  {
    heading: 'Giám sát & Hạ tầng',
    items: [
      { to: '/', labelKey: 'nav.overview', icon: Activity, end: true },
      { to: '/dcdr-topology', labelKey: 'nav.dcdrTopology', icon: Network, end: false },
      { to: '/servers', labelKey: 'nav.servers', icon: Server, end: false },
      { to: '/services', labelKey: 'nav.services', icon: Cpu, end: false },
      { to: '/portal-analytics', labelKey: 'nav.portalAnalytics', icon: MousePointerClick, end: false },
    ],
  },
  {
    heading: 'Triển khai & Dịch vụ',
    items: [
      { to: '/cicd', labelKey: 'nav.cicd', icon: GitBranch, end: false },
      { to: '/argocd', labelKey: 'nav.argocd', icon: GitMerge, end: false },
      { to: '/cloud-apps', labelKey: 'nav.cloudApps', icon: Cloud, end: false },
      { to: '/docker', labelKey: 'nav.docker', icon: Container, end: false },
      { to: '/storage', labelKey: 'nav.minioStorage', icon: HardDrive, end: false },
    ],
  },
  {
    heading: 'Công cụ & Hệ thống',
    items: [
      { to: '/web-terminal', labelKey: 'nav.webTerminal', icon: TerminalSquare, end: false },
      { to: '/logs', labelKey: 'nav.logs', icon: ScrollText, end: false },
      { to: '/logs-viewer', labelKey: 'nav.logsViewer', icon: FileText, end: false },
      { to: '/settings', labelKey: 'nav.settings', icon: Settings, end: false },
    ],
  },
];

export function Sidebar() {
  const { health, dockerStatus } = useAppStatus();
  const { t } = useLanguage();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface">
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Terminal className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold tracking-tight text-foreground">
            DevOps Control
          </p>
          <p className="truncate text-[11px] text-muted-foreground">Quản trị hạ tầng</p>
        </div>
      </div>

      <nav aria-label="Điều hướng chính" className="flex-1 space-y-4 overflow-y-auto px-3 py-3.5">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.heading}
            </p>
            {group.items.map((item) => {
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
                      'flex items-center justify-between rounded-md px-2.5 py-2 text-[12.5px] transition-colors',
                      isActive
                        ? 'bg-blue-50 font-semibold text-blue-700'
                        : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn('h-4 w-4 shrink-0', isActive ? 'text-blue-600' : 'text-slate-400')}
                          aria-hidden="true"
                        />
                        <span>{t(item.labelKey)}</span>
                      </span>
                      {badgeCount !== null && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-600">
                          {badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border bg-slate-50/70 px-4 py-2.5">
        <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
          <span>DCC {health?.version ? `v${health.version}` : 'v0.1.0'}</span>
          <span>VI · Sáng</span>
        </div>
      </div>
    </aside>
  );
}
