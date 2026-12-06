import { useState } from 'react';
import { ExternalLink, HardDrive, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type MinioCluster = 'dc' | 'dr';

const CLUSTERS: Record<
  MinioCluster,
  {
    label: string;
    node: string;
    badge: string;
    path: string;
    ip: string;
    desc: string;
  }
> = {
  dc: {
    label: 'DC MinIO',
    node: 'dc-ops-01',
    badge: 'PRIMARY • DC',
    path: '/minio/dc/',
    ip: '192.168.132.40:9001',
    desc: 'Bucket wifi-haiphong (ảnh/video cổng chào & archive log 12 tháng)',
  },
  dr: {
    label: 'DR MinIO',
    node: 'dr-minio-01',
    badge: 'MIRROR • DR',
    path: '/minio/dr/',
    ip: '192.168.232.40:9001',
    desc: 'Mirror wifi-haiphong (sync 5p/lần) & bản build dự phòng backups/deploy',
  },
};

function resolveBaseOrigin(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'https://devops-control-center-helix.duckdns.org';
  }
  return '';
}

export function MinioStoragePage() {
  const [cluster, setCluster] = useState<MinioCluster>('dc');
  const [reloadKey, setReloadKey] = useState(0);

  const active = CLUSTERS[cluster];
  const src = `${resolveBaseOrigin()}${active.path}`;

  return (
    <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-border bg-background p-0.5">
            {(['dc', 'dr'] as const).map((key) => {
              const item = CLUSTERS[key];
              const isSelected = cluster === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCluster(key)}
                  className={cn(
                    'flex items-center gap-2 rounded px-3 py-1.5 text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  <span className="font-mono text-[10px] opacity-80">({item.node})</span>
                </button>
              );
            })}
          </div>

          <Badge variant={cluster === 'dc' ? 'success' : 'warning'}>{active.badge}</Badge>
          <span className="hidden text-xs text-muted-foreground xl:inline">{active.desc}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-[11px] text-muted-foreground md:inline">
            {active.ip}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadKey((k) => k + 1)}
            className="h-7 gap-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tải lại</span>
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

      <div className="relative flex-1 overflow-hidden rounded-lg border border-border bg-background">
        <iframe
          key={`${cluster}-${reloadKey}`}
          src={src}
          title={`${active.label} Console`}
          className="h-full w-full border-0"
          allow="clipboard-read; clipboard-write"
        />
      </div>
    </div>
  );
}
