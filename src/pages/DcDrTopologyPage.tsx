import { ExternalLink } from 'lucide-react';

function resolveLiveUrl(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'https://devops-control-center-helix.duckdns.org/dcdr-live/';
  }
  return '/dcdr-live/';
}

export function DcDrTopologyPage() {
  const src = resolveLiveUrl();

  return (
    <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-2">
      <div className="flex items-center justify-end">
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Mở toàn màn hình</span>
        </a>
      </div>
      <div className="relative flex-1 overflow-hidden rounded-lg border border-border bg-[#0b1120]">
        <iframe
          src={src}
          title="DC-DR Live Topology"
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
