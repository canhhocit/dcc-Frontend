import * as React from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';

export interface RootServerStatusItem {
  envId: string;
  name: string;
  host: string;
  port: number;
  status: 'ONLINE' | 'OFFLINE';
  previousStatus: 'ONLINE' | 'OFFLINE';
  timestamp: string;
  latencyMs: number;
  error?: string | null;
}

interface RootServerStatusContextValue {
  statuses: RootServerStatusItem[];
  streamConnected: boolean;
}

const RootServerStatusContext = React.createContext<RootServerStatusContextValue>({
  statuses: [],
  streamConnected: false,
});

export function RootServerStatusProvider({ children }: { children: React.ReactNode }) {
  const { pushToast } = useToast();
  const { t } = useLanguage();
  const [statuses, setStatuses] = React.useState<RootServerStatusItem[]>([]);
  const [streamConnected, setStreamConnected] = React.useState(false);

  React.useEffect(() => {
    if (typeof EventSource === 'undefined') {
      return;
    }
    const url = apiClient.getRootServerStatusStreamUrl();
    const es = new EventSource(url);

    const onOpen = () => setStreamConnected(true);
    const onError = () => setStreamConnected(false);

    const onSnapshot = (evt: MessageEvent<string>) => {
      try {
        const list = JSON.parse(evt.data) as RootServerStatusItem[];
        if (Array.isArray(list)) {
          setStatuses(list);
          setStreamConnected(true);
        }
      } catch {
        // Ignore malformed snapshot
      }
    };

    const onStatusChange = (evt: MessageEvent<string>) => {
      try {
        const data = JSON.parse(evt.data) as RootServerStatusItem;
        setStatuses((prev) => {
          const idx = prev.findIndex((item) => item.envId === data.envId);
          if (idx === -1) return [...prev, data];
          const next = [...prev];
          next[idx] = data;
          return next;
        });
        const target = `${data.name} (${data.host}:${data.port})`;
        if (data.status === 'OFFLINE') {
          pushToast({
            variant: 'error',
            title: `${t('alert.serverOfflineTitle')}: ${data.name}`,
            description: data.error ? `${target} — ${data.error}` : target,
            durationMs: 10000,
          });
        } else if (data.status === 'ONLINE') {
          pushToast({
            variant: 'success',
            title: `${t('alert.serverOnlineTitle')}: ${data.name}`,
            description: target,
            durationMs: 7000,
          });
        }
      } catch {
        // Ignore malformed event
      }
    };

    es.addEventListener('open', onOpen);
    es.addEventListener('error', onError);
    es.addEventListener('snapshot', onSnapshot as EventListener);
    es.addEventListener('status-change', onStatusChange as EventListener);

    return () => {
      es.removeEventListener('open', onOpen);
      es.removeEventListener('error', onError);
      es.removeEventListener('snapshot', onSnapshot as EventListener);
      es.removeEventListener('status-change', onStatusChange as EventListener);
      es.close();
    };
  }, [pushToast, t]);

  const value = React.useMemo(
    () => ({ statuses, streamConnected }),
    [statuses, streamConnected],
  );

  return (
    <RootServerStatusContext.Provider value={value}>
      {children}
    </RootServerStatusContext.Provider>
  );
}

export function useRootServerStatus(): RootServerStatusContextValue {
  return React.useContext(RootServerStatusContext);
}
