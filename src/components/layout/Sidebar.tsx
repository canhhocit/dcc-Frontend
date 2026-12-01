import { NavLink } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  Container,
  Cpu,
  GitBranch,
  GitMerge,
  Layers,
  ScrollText,
  Server,
  Settings,
  Terminal,
} from 'lucide-react';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Activity, end: true },
  { to: '/servers', label: 'Servers', icon: Server, end: false },
  { to: '/services', label: 'VM Services', icon: Cpu, end: false },
  { to: '/cicd', label: 'CI/CD & Deploy', icon: GitBranch, end: false },
  { to: '/argocd', label: 'ArgoCD', icon: GitMerge, end: false },
  { to: '/containers', label: 'Containers', icon: Container, end: false },
  { to: '/images', label: 'Images', icon: Layers, end: false },
  { to: '/logs', label: 'Logs', icon: ScrollText, end: false },
  { to: '/audit', label: 'Audit History', icon: ClipboardList, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const;

export function Sidebar() {
  const { health, dockerStatus } = useAppStatus();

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
          <p className="truncate font-mono text-[10px] text-muted-foreground">local console</p>
        </div>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.to === '/containers' && dockerStatus?.available
              ? dockerStatus.containersRunning
              : item.to === '/images' && dockerStatus?.available
                ? dockerStatus.imagesCount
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
                <span>{item.label}</span>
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
