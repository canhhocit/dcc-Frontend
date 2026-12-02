import * as React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { apiClient } from '@/lib/api-client';

interface RootServerStatusEvent {
  envId: string;
  name: string;
  host: string;
  port: number;
  status: 'ONLINE' | 'OFFLINE';
  previousStatus: 'ONLINE' | 'OFFLINE';
  timestamp: string;
  error?: string | null;
}

export function AppShell() {
  const { pushToast } = useToast();
  const { t } = useLanguage();

  React.useEffect(() => {
    if (typeof EventSource === 'undefined') {
      return;
    }
    const url = apiClient.getRootServerStatusStreamUrl();
    const es = new EventSource(url);

    const onStatusChange = (evt: MessageEvent<string>) => {
      try {
        const data = JSON.parse(evt.data) as RootServerStatusEvent;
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
        // Ignore malformed SSE payload
      }
    };

    es.addEventListener('status-change', onStatusChange as EventListener);
    return () => {
      es.removeEventListener('status-change', onStatusChange as EventListener);
      es.close();
    };
  }, [pushToast, t]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-5">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
