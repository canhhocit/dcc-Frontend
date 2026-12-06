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
    <div className="flex h-[calc(100vh-5.75rem)] flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">
            Theo dõi trực tiếp lưu lượng, cụm 11 VM (8 DC + 3 DR), đồng bộ WAL và xuất biên bản diễn tập.
          </p>
        </div>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-white px-3 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Mở toàn màn hình</span>
        </a>
      </div>
      <div className="relative flex-1 overflow-hidden rounded-xl border border-border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <iframe
          src={src}
          title="Sơ đồ vận hành DC–DR trực tiếp"
          className="h-full w-full border-0 bg-white"
        />
      </div>
    </div>
  );
}
