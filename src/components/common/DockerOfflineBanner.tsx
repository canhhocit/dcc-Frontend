import { Container, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DockerOfflineBannerProps {
  message?: string | null;
  onRetry?: () => void;
  compact?: boolean;
}

export function DockerOfflineBanner({ message, onRetry, compact = false }: DockerOfflineBannerProps) {
  if (compact) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs"
      >
        <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
          <Container className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Docker Engine offline.</strong>{' '}
            {message || 'Start Docker Desktop or the local Docker daemon to manage containers, images, and logs.'}
          </span>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 py-12 text-center"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
        <Container className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-sm font-semibold text-foreground">Docker Engine Disconnected</h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
        {message ||
          'Unable to reach the local Docker daemon. Start Docker Desktop or verify the Docker CLI path in Settings. Host system monitoring, audit history, and settings remain fully available.'}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Check Connection
        </Button>
      )}
    </div>
  );
}
