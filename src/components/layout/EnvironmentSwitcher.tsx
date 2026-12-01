import * as React from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Monitor, Server, Settings2 } from 'lucide-react';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { cn } from '@/lib/utils';
import type { EnvironmentDto } from '@/types/api';

export function formatEnvironmentLabel(env: EnvironmentDto): string {
  if (env.type === 'LOCAL') return env.name || 'Local Machine';
  return `${env.name} · ${env.host}:${env.port ?? 22}`;
}

function EnvIcon({ env, className }: { env: EnvironmentDto; className?: string }) {
  const Icon = env.type === 'LOCAL' ? Monitor : Server;
  return <Icon className={cn('h-3.5 w-3.5 shrink-0', className)} aria-hidden="true" />;
}

export function EnvironmentSwitcher() {
  const { environments, activeEnv, activeEnvId, setActiveEnvId } = useEnvironment();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const localEnvs = environments.filter((e) => e.type === 'LOCAL');
  const remoteEnvs = environments.filter((e) => e.type !== 'LOCAL');

  const renderOption = (env: EnvironmentDto) => {
    const selected = env.id === activeEnvId;
    return (
      <li key={env.id} role="none">
        <button
          type="button"
          role="option"
          aria-selected={selected}
          onClick={() => {
            setActiveEnvId(env.id);
            setOpen(false);
          }}
          className={cn(
            'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors',
            selected ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )}
        >
          <EnvIcon env={env} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-foreground">{env.name}</span>
            <span className="block truncate font-mono text-[10px] text-muted-foreground">
              {env.type === 'LOCAL'
                ? env.host || '127.0.0.1'
                : `${env.username ?? ''}@${env.host}:${env.port ?? 22}`}
            </span>
          </span>
          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />}
        </button>
      </li>
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Active environment: ${formatEnvironmentLabel(activeEnv)}`}
        title="Switch environment"
        className="inline-flex h-7 max-w-[300px] items-center gap-1.5 rounded border border-border bg-background px-2 font-mono text-[11px] text-foreground transition-colors hover:bg-accent"
      >
        <EnvIcon env={activeEnv} className={activeEnv.type === 'LOCAL' ? 'text-muted-foreground' : 'text-primary'} />
        <span className="truncate" data-testid="active-env-label">
          {formatEnvironmentLabel(activeEnv)}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-md border border-border bg-surface p-1 shadow-lg">
          <ul role="listbox" aria-label="Environments" className="max-h-80 space-y-0.5 overflow-y-auto">
            {localEnvs.length > 0 && (
              <li role="presentation" className="px-2 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Local
              </li>
            )}
            {localEnvs.map(renderOption)}
            <li role="presentation" className="px-2 pb-0.5 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Remote SSH Servers
            </li>
            {remoteEnvs.length === 0 ? (
              <li role="presentation" className="px-2 py-1.5 text-[11px] text-muted-foreground">
                No remote servers configured.
              </li>
            ) : (
              remoteEnvs.map(renderOption)
            )}
          </ul>
          <div className="mt-1 border-t border-border pt-1">
            <Link
              to="/servers"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              Manage servers
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
