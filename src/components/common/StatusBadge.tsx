import { Badge } from '@/components/ui/badge';

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();

  let variant: 'success' | 'warning' | 'destructive' | 'info' | 'muted' = 'muted';
  let dotClass = 'bg-muted-foreground';

  if (
    normalized === 'running' ||
    normalized === 'up' ||
    normalized === 'connected' ||
    normalized === 'active' ||
    normalized === 'success' ||
    normalized === 'online'
  ) {
    variant = 'success';
    dotClass = 'bg-emerald-500';
  } else if (
    normalized === 'paused' ||
    normalized === 'restarting' ||
    normalized === 'degraded' ||
    normalized === 'disconnected' ||
    normalized === 'offline' ||
    normalized === 'unavailable'
  ) {
    variant = 'warning';
    dotClass = 'bg-amber-500';
  } else if (
    normalized === 'dead' ||
    normalized === 'failed' ||
    normalized === 'error'
  ) {
    variant = 'destructive';
    dotClass = 'bg-red-500';
  } else if (normalized === 'planned' || normalized === 'created') {
    variant = 'info';
    dotClass = 'bg-blue-500';
  }

  return (
    <Badge variant={variant} className="capitalize">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      <span>{status}</span>
    </Badge>
  );
}
