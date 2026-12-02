import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Container,
  Download,
  Globe,
  HardDrive,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAppStatus } from '@/contexts/AppStatusContext';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { ContainersPage } from '@/pages/ContainersPage';
import { ImagesPage } from '@/pages/ImagesPage';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/lib/utils';
import type { DockerHubImageDto, DockerVolumeDto } from '@/types/api';

type DockerTab = 'containers' | 'images' | 'volumes' | 'hub';

export function DockerPage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as DockerTab | null) ?? 'containers';
  const [activeTab, setActiveTab] = React.useState<DockerTab>(
    ['containers', 'images', 'volumes', 'hub'].includes(initialTab) ? initialTab : 'containers',
  );

  const switchTab = (tab: DockerTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2.5">
        {(
          [
            { id: 'containers', label: t('docker.containers'), icon: Container },
            { id: 'images', label: t('docker.images'), icon: Layers },
            { id: 'volumes', label: t('docker.volumes'), icon: HardDrive },
            { id: 'hub', label: t('docker.hub'), icon: Globe },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'containers' && <ContainersPage />}
      {activeTab === 'images' && <ImagesPage />}
      {activeTab === 'volumes' && <VolumesTab />}
      {activeTab === 'hub' && <DockerHubTab />}
    </div>
  );
}

function VolumesTab() {
  const { refreshTick } = useAppStatus();
  const { activeEnvId } = useEnvironment();
  const { pushToast } = useToast();
  const [volumes, setVolumes] = React.useState<DockerVolumeDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [removeTarget, setRemoveTarget] = React.useState<string | null>(null);
  const [removing, setRemoving] = React.useState(false);

  const loadVolumes = React.useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiClient.getVolumes(activeEnvId);
      setVolumes(list);
    } catch (err) {
      pushToast({
        title: 'Failed to load Docker volumes',
        description: err instanceof Error ? err.message : 'Docker may be offline',
        variant: 'error',
      });
      setVolumes([]);
    } finally {
      setLoading(false);
    }
  }, [activeEnvId, pushToast]);

  React.useEffect(() => {
    void loadVolumes();
  }, [loadVolumes, refreshTick]);

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await apiClient.removeVolume(removeTarget, activeEnvId);
      pushToast({ title: `Removed volume "${removeTarget}"`, variant: 'success' });
      setRemoveTarget(null);
      await loadVolumes();
    } catch (err) {
      pushToast({
        title: `Failed to remove volume`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Persistent Docker volumes on the active environment ({volumes.length}).
        </p>
        <Button variant="outline" size="sm" disabled={loading} onClick={() => void loadVolumes()}>
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {volumes.length === 0 && !loading ? (
        <EmptyState
          icon={<HardDrive className="h-4 w-4" />}
          title="No Docker volumes found"
          description="Volumes created by containers or docker compose will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Driver</th>
                  <th className="px-4 py-2.5">Scope</th>
                  <th className="px-4 py-2.5">Mountpoint</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {volumes.map((vol) => (
                  <tr key={vol.name} className="hover:bg-accent/30">
                    <td className="px-4 py-2.5 font-mono font-medium">{vol.name}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">{vol.driver}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">{vol.scope}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground truncate max-w-xs">
                      {vol.mountpoint}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => setRemoveTarget(vol.name)}
                        title="Remove volume"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => { if (!open) setRemoveTarget(null); }}
        title={`Remove volume "${removeTarget ?? ''}"?`}
        description="This permanently deletes the Docker volume and all data stored inside it."
        confirmLabel="Remove Volume"
        variant="destructive"
        loading={removing}
        onConfirm={handleRemove}
      />
    </div>
  );
}

function DockerHubTab() {
  const { refreshTick } = useAppStatus();
  const { activeEnvId } = useEnvironment();
  const { pushToast } = useToast();
  const [query, setQuery] = React.useState('');
  const [searching, setSearching] = React.useState(false);
  const [results, setResults] = React.useState<DockerHubImageDto[]>([]);
  const [pullingName, setPullingName] = React.useState<string | null>(null);
  const hasSearched = React.useRef(false);

  const searchImages = React.useCallback(async (q: string) => {
    if (!q) return;
    setSearching(true);
    try {
      const list = await apiClient.searchDockerHub(q, activeEnvId);
      setResults(list);
    } catch (err) {
      pushToast({
        title: 'Docker Hub search failed',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSearching(false);
    }
  }, [activeEnvId, pushToast]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    hasSearched.current = true;
    await searchImages(q);
  };

  const previousRefreshTick = React.useRef(refreshTick);
  React.useEffect(() => {
    if (previousRefreshTick.current === refreshTick) return;
    previousRefreshTick.current = refreshTick;
    if (hasSearched.current && query.trim()) {
      void searchImages(query.trim());
    }
  }, [query, refreshTick, searchImages]);

  const handlePull = async (name: string) => {
    setPullingName(name);
    try {
      const res = await apiClient.pullImage(name, activeEnvId);
      pushToast({ title: `Pulled "${res.reference}"`, description: res.status, variant: 'success' });
    } catch (err) {
      pushToast({
        title: `Failed to pull "${name}"`,
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setPullingName(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Docker Hub (e.g. nginx, postgres, redis, minio)..."
            className="h-8 pl-8 text-xs font-mono"
          />
        </div>
        <Button type="submit" size="sm" disabled={searching}>
          {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Search Docker Hub
        </Button>
      </form>

      {results.length === 0 ? (
        <EmptyState
          icon={<Globe className="h-4 w-4" />}
          title="Search Docker Hub images"
          description="Search public repositories on Docker Hub and pull images directly into the active environment."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11px] font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Repository</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Stars</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {results.map((item) => (
                  <tr key={item.name} className="hover:bg-accent/30">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium">{item.name}</span>
                        {item.official && <Badge variant="success">Official</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground max-w-md truncate">
                      {item.description || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 text-amber-500" />
                        {item.starCount}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pullingName === item.name}
                        onClick={() => void handlePull(item.name)}
                      >
                        {pullingName === item.name ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        Pull
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
