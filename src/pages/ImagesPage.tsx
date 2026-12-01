import * as React from 'react';
import {
  Download,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useToast } from '@/contexts/ToastContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { DockerOfflineBanner } from '@/components/common/DockerOfflineBanner';
import { ErrorState } from '@/components/common/ErrorState';
import { EmptyState } from '@/components/common/EmptyState';
import { formatBytes, formatTimestamp, validateImageReference } from '@/lib/utils';
import type { DockerImage, DockerStatus } from '@/types/api';

export function ImagesPage() {
  const { refreshTick, setDockerStatus } = useAppStatus();
  const { activeEnvId } = useEnvironment();
  const { pushToast } = useToast();

  const [dockerStatus, setLocalDockerStatus] = React.useState<DockerStatus | null>(null);
  const [images, setImages] = React.useState<DockerImage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);
  const [search, setSearch] = React.useState('');

  // Pull dialog state
  const [pullOpen, setPullOpen] = React.useState(false);
  const [pullRef, setPullRef] = React.useState('');
  const [pullValidationError, setPullValidationError] = React.useState<string | null>(null);
  const [pullLoading, setPullLoading] = React.useState(false);
  const [pullOutput, setPullOutput] = React.useState<string[] | null>(null);

  // Remove dialog state
  const [removeTarget, setRemoveTarget] = React.useState<DockerImage | null>(null);
  const [forceRemove, setForceRemove] = React.useState(false);
  const [removeLoading, setRemoveLoading] = React.useState(false);

  const loadImages = React.useCallback(async () => {
    setError(null);
    try {
      const status = await apiClient.getDockerStatus(activeEnvId);
      setLocalDockerStatus(status);
      setDockerStatus(status);

      if (!status.available) {
        setImages([]);
        setLoading(false);
        return;
      }

      const list = await apiClient.getImages(activeEnvId);
      setImages(list);
      setLoading(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'DOCKER_UNAVAILABLE') {
        const offline: DockerStatus = {
          available: false,
          engineVersion: null,
          apiVersion: null,
          os: null,
          architecture: null,
          containersRunning: 0,
          containersPaused: 0,
          containersStopped: 0,
          imagesCount: 0,
          message: err.message,
        };
        setLocalDockerStatus(offline);
        setDockerStatus(offline);
        setImages([]);
      } else {
        setError({
          message: err instanceof Error ? err.message : 'Failed to load images',
          code: err instanceof ApiClientError ? err.code : undefined,
        });
      }
      setLoading(false);
    }
  }, [activeEnvId, setDockerStatus]);

  React.useEffect(() => {
    setLoading(true);
    setImages([]);
    setRemoveTarget(null);
    setPullOpen(false);
  }, [activeEnvId]);

  React.useEffect(() => {
    void loadImages();
  }, [loadImages, refreshTick]);

  const filteredImages = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return images;
    return images.filter(
      (img) =>
        img.repository.toLowerCase().includes(q) ||
        img.tag.toLowerCase().includes(q) ||
        img.shortId.toLowerCase().includes(q),
    );
  }, [images, search]);

  const handlePullSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateImageReference(pullRef);
    if (validationErr) {
      setPullValidationError(validationErr);
      return;
    }

    setPullValidationError(null);
    setPullLoading(true);
    setPullOutput(null);

    try {
      const res = await apiClient.pullImage(pullRef.trim(), activeEnvId);
      setPullOutput(res.outputLines);
      pushToast({
        title: `Pulled ${res.reference}`,
        description: res.status,
        variant: 'success',
      });
      await loadImages();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to pull image';
      setPullValidationError(msg);
      pushToast({
        title: 'Image pull failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      setPullLoading(false);
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removeTarget) return;
    setRemoveLoading(true);
    try {
      const res = await apiClient.removeImage(removeTarget.id, forceRemove, activeEnvId);
      pushToast({
        title: `Removed ${removeTarget.repository}:${removeTarget.tag}`,
        description: res.message,
        variant: 'success',
      });
      setRemoveTarget(null);
      setForceRemove(false);
      await loadImages();
    } catch (err) {
      pushToast({
        title: `Failed to remove ${removeTarget.repository}:${removeTarget.tag}`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setRemoveLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-4 space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </Card>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Failed to load Docker images"
        message={error.message}
        code={error.code}
        onRetry={() => {
          setLoading(true);
          void loadImages();
        }}
      />
    );
  }

  if (dockerStatus && !dockerStatus.available) {
    return (
      <DockerOfflineBanner
        message={dockerStatus.message}
        onRetry={() => {
          setLoading(true);
          void loadImages();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-64">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search repository, tag, ID..."
            aria-label="Search images"
            className="pl-8"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              setPullRef('');
              setPullValidationError(null);
              setPullOutput(null);
              setPullOpen(true);
            }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Pull Image
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadImages()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {filteredImages.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-4 w-4" />}
          title={images.length === 0 ? 'No local images' : 'No matching images'}
          description={
            images.length === 0
              ? 'Pull a container image from Docker Hub or another registry to get started.'
              : 'No images matched your search query.'
          }
          action={
            images.length === 0 ? (
              <Button size="sm" onClick={() => setPullOpen(true)}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Pull Image
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Repository</th>
                  <th className="px-4 py-2.5">Tag</th>
                  <th className="px-4 py-2.5">Image ID</th>
                  <th className="px-4 py-2.5 text-right">Size</th>
                  <th className="px-4 py-2.5">Created</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredImages.map((img) => (
                  <tr key={`${img.id}-${img.repository}-${img.tag}`} className="hover:bg-accent/30">
                    <td className="px-4 py-2.5 font-mono font-medium text-foreground">
                      {img.repository}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline" className="font-mono">
                        {img.tag}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {img.shortId}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px] tabular-nums text-foreground">
                      {formatBytes(img.sizeBytes)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {formatTimestamp(img.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:border-destructive/50 hover:text-destructive"
                        onClick={() => {
                          setForceRemove(false);
                          setRemoveTarget(img);
                        }}
                        aria-label={`Remove ${img.repository}:${img.tag}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pull Image Dialog */}
      <Dialog open={pullOpen} onOpenChange={(open) => !pullLoading && setPullOpen(open)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Pull Docker Image</DialogTitle>
            <DialogDescription>
              Enter an image reference (e.g. <span className="font-mono">nginx:alpine</span> or{' '}
              <span className="font-mono">postgres:16-alpine</span>) to download from a registry.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePullSubmit} className="space-y-3">
            <div>
              <label htmlFor="pull-image-ref" className="mb-1.5 block text-xs font-medium">
                Image Reference
              </label>
              <Input
                id="pull-image-ref"
                value={pullRef}
                onChange={(e) => {
                  setPullRef(e.target.value);
                  if (pullValidationError) setPullValidationError(null);
                }}
                placeholder="nginx:alpine"
                className="font-mono"
                disabled={pullLoading}
                autoFocus
              />
              {pullValidationError && (
                <p role="alert" className="mt-1.5 text-[11px] text-destructive">
                  {pullValidationError}
                </p>
              )}
            </div>

            {pullOutput && pullOutput.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded border border-border bg-background p-2.5 font-mono text-[11px] text-muted-foreground">
                {pullOutput.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap break-all">
                    {line}
                  </div>
                ))}
              </div>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                disabled={pullLoading}
                onClick={() => setPullOpen(false)}
              >
                Close
              </Button>
              <Button type="submit" disabled={pullLoading}>
                {pullLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {pullLoading ? 'Pulling...' : 'Pull Image'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Image Confirmation Dialog with Force Option */}
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveTarget(null);
            setForceRemove(false);
          }
        }}
        title={`Remove image "${removeTarget ? `${removeTarget.repository}:${removeTarget.tag}` : ''}"?`}
        description={`This permanently removes image ${removeTarget?.shortId ?? ''} (${formatBytes(removeTarget?.sizeBytes)}) from the local Docker engine.`}
        confirmLabel="Remove Image"
        variant="destructive"
        loading={removeLoading}
        onConfirm={handleRemoveConfirm}
      >
        <label className="flex cursor-pointer items-start gap-2 rounded border border-border bg-background p-2.5 text-xs">
          <input
            type="checkbox"
            checked={forceRemove}
            onChange={(e) => setForceRemove(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-input accent-destructive"
          />
          <span>
            <strong className="font-medium text-foreground">Force removal</strong>
            <span className="block text-[11px] text-muted-foreground">
              Remove the image even if it is referenced by stopped containers or multiple tags.
            </span>
          </span>
        </label>
      </ConfirmDialog>
    </div>
  );
}
