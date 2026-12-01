import * as React from 'react';
import { apiClient } from '@/lib/api-client';
import type { SystemMetricsSnapshot } from '@/types/api';

export type StreamConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface UseMetricsStreamOptions {
  enabled?: boolean;
  maxPoints?: number;
  initialHistory?: SystemMetricsSnapshot[];
  envId?: string;
}

export function useMetricsStream({
  enabled = true,
  maxPoints = 60,
  initialHistory,
  envId = 'local',
}: UseMetricsStreamOptions = {}) {
  const [history, setHistory] = React.useState<SystemMetricsSnapshot[]>(initialHistory ?? []);
  const [latest, setLatest] = React.useState<SystemMetricsSnapshot | null>(
    initialHistory && initialHistory.length > 0 ? initialHistory[initialHistory.length - 1] : null,
  );
  const [connectionState, setConnectionState] = React.useState<StreamConnectionState>(
    enabled ? 'connecting' : 'disconnected',
  );

  const seedHistory = React.useCallback(
    (points: SystemMetricsSnapshot[]) => {
      const sliced = points.slice(-maxPoints);
      setHistory(sliced);
      if (sliced.length > 0) {
        setLatest(sliced[sliced.length - 1]);
      } else {
        setLatest(null);
      }
    },
    [maxPoints],
  );

  // Reset buffered telemetry when switching environments
  React.useEffect(() => {
    setHistory([]);
    setLatest(null);
  }, [envId]);

  React.useEffect(() => {
    if (!enabled || typeof EventSource === 'undefined') {
      setConnectionState('disconnected');
      return;
    }

    let closed = false;
    setConnectionState('connecting');
    const url = apiClient.getSystemMetricsStreamUrl(envId);
    const es = new EventSource(url);

    const onOpen = () => {
      if (!closed) setConnectionState('connected');
    };

    const onMetrics = (event: MessageEvent<string>) => {
      if (closed) return;
      try {
        const snapshot = JSON.parse(event.data) as SystemMetricsSnapshot;
        setConnectionState('connected');
        setLatest(snapshot);
        setHistory((prev) => {
          const next = prev.length >= maxPoints ? prev.slice(prev.length - maxPoints + 1) : prev;
          return [...next, snapshot];
        });
      } catch {
        // Ignore malformed SSE frames
      }
    };

    const onError = () => {
      if (closed) return;
      if (es.readyState === EventSource.CLOSED) {
        setConnectionState('disconnected');
      } else {
        setConnectionState('reconnecting');
      }
    };

    es.addEventListener('open', onOpen);
    es.addEventListener('metrics', onMetrics as EventListener);
    es.addEventListener('error', onError);

    return () => {
      closed = true;
      es.removeEventListener('open', onOpen);
      es.removeEventListener('metrics', onMetrics as EventListener);
      es.removeEventListener('error', onError);
      es.close();
    };
  }, [enabled, envId, maxPoints]);

  return {
    history,
    latest,
    connectionState,
    seedHistory,
  };
}
