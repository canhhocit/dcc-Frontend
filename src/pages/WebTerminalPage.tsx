import { useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck, TerminalSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function resolveTerminalUrl(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'https://devops-control-center-helix.duckdns.org/terminal/';
  }
  return '/terminal/';
}

export function WebTerminalPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const src = resolveTerminalUrl();

  return (
    <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <TerminalSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            Bastion SSH Web Terminal (dc-mgmt-01)
          </span>
          <Badge variant="success">2 Host + 11 VM</Badge>
          <span className="hidden items-center gap-1 text-xs text-muted-foreground lg:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>Tự động ghi log phiên tại /var/log/bastion-sessions/</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((k) => k + 1)}
            className="h-7 gap-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kết nối lại</span>
          </Button>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mở tab mới</span>
          </a>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-lg border border-border bg-[#0f172a]">
        <iframe
          key={reloadKey}
          src={src}
          title="Bastion Web Terminal"
          className="h-full w-full border-0"
          allow="clipboard-read; clipboard-write"
        />
      </div>
    </div>
  );
}
