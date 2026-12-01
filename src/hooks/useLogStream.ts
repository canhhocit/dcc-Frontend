import * as React from 'react';
import { apiClient } from '@/lib/api-client';
import type { LogLine, LogStreamStatusEvent } from '@/types/api';

export const MAX_LOG_BUFFER_LINES = 2000;

export type LogStreamStatus = 'idle' | 'connecting' | 'streaming' | 'paused' | 'error';

export interface BufferedLogLine extends LogLine {
  _id: number;
}

export function useLogStream(containerId: string | null, tail: number, envId = 'local') {
  const [lines, setLines] = React.useState<BufferedLogLine[]>([]);
  const [status, setStatus] = React.useState<LogStreamStatus>('idle');
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [droppedCount, setDroppedCount] = React.useState(0);

  const eventSourceRef = React.useRef<EventSource | null>(null);
  const pausedRef = React.useRef(false);
  const pausedBufferRef = React.useRef<BufferedLogLine[]>([]);
  const idCounterRef = React.useRef(1);

  const appendLines = React.useCallback((incoming: LogLine[]) => {
    if (incoming.length === 0) return;
    const wrapped: BufferedLogLine[] = incoming.map((item) => ({
      ...item,
      _id: idCounterRef.current++,
    }));

    if (pausedRef.current) {
      const combined = [...pausedBufferRef.current, ...wrapped];
      pausedBufferRef.current =
        combined.length > MAX_LOG_BUFFER_LINES
          ? combined.slice(combined.length - MAX_LOG_BUFFER_LINES)
          : combined;
      return;
    }

    setLines((prev) => {
      const combined = [...prev, ...wrapped];
      if (combined.length > MAX_LOG_BUFFER_LINES) {
        const overflow = combined.length - MAX_LOG_BUFFER_LINES;
        setDroppedCount((d) => d + overflow);
        return combined.slice(overflow);
      }
      return combined;
    });
  }, []);

  const replaceLines = React.useCallback((incoming: LogLine[]) => {
    const trimmed =
      incoming.length > MAX_LOG_BUFFER_LINES
        ? incoming.slice(incoming.length - MAX_LOG_BUFFER_LINES)
        : incoming;
    setDroppedCount(Math.max(0, incoming.length - trimmed.length));
    setLines(
      trimmed.map((item) => ({
        ...item,
        _id: idCounterRef.current++,
      })),
    );
  }, []);

  const disconnect = React.useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    pausedRef.current = false;
    pausedBufferRef.current = [];
    setStatus('idle');
    setStatusMessage(null);
  }, []);

  const connect = React.useCallback(() => {
    if (!containerId || typeof EventSource === 'undefined') return;
    disconnect();
    setStatus('connecting');
    setStatusMessage('Connecting to log stream...');
    setLines([]);
    setDroppedCount(0);

    const url = apiClient.getContainerLogStreamUrl(containerId, tail, true, envId);
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.addEventListener('open', () => {
      if (eventSourceRef.current !== es) return;
      setStatus(pausedRef.current ? 'paused' : 'streaming');
      setStatusMessage('Live stream connected');
    });

    es.addEventListener('status', (event: Event) => {
      if (eventSourceRef.current !== es) return;
      try {
        const data = JSON.parse((event as MessageEvent<string>).data) as LogStreamStatusEvent;
        setStatusMessage(data.message);
        if (data.connected) {
          setStatus(pausedRef.current ? 'paused' : 'streaming');
        } else {
          setStatus('idle');
          es.close();
          eventSourceRef.current = null;
        }
      } catch {
        // Ignore malformed status event
      }
    });

    es.addEventListener('log', (event: Event) => {
      if (eventSourceRef.current !== es) return;
      try {
        const line = JSON.parse((event as MessageEvent<string>).data) as LogLine;
        appendLines([line]);
      } catch {
        // Ignore malformed log frame
      }
    });

    es.addEventListener('error', () => {
      if (eventSourceRef.current !== es) return;
      if (es.readyState === EventSource.CLOSED) {
        setStatus('error');
        setStatusMessage('Log stream disconnected');
        eventSourceRef.current = null;
      } else {
        setStatus('connecting');
        setStatusMessage('Reconnecting to log stream...');
      }
    });
  }, [appendLines, containerId, disconnect, envId, tail]);

  const togglePause = React.useCallback(() => {
    if (status !== 'streaming' && status !== 'paused') return;
    if (pausedRef.current) {
      pausedRef.current = false;
      const queued = pausedBufferRef.current;
      pausedBufferRef.current = [];
      if (queued.length > 0) {
        setLines((prev) => {
          const combined = [...prev, ...queued];
          if (combined.length > MAX_LOG_BUFFER_LINES) {
            const overflow = combined.length - MAX_LOG_BUFFER_LINES;
            setDroppedCount((d) => d + overflow);
            return combined.slice(overflow);
          }
          return combined;
        });
      }
      setStatus('streaming');
      setStatusMessage('Live stream resumed');
    } else {
      pausedRef.current = true;
      setStatus('paused');
      setStatusMessage('Stream paused (buffering incoming lines)');
    }
  }, [status]);

  const clearLines = React.useCallback(() => {
    setLines([]);
    pausedBufferRef.current = [];
    setDroppedCount(0);
  }, []);

  // Cleanup when containerId or envId changes or component unmounts
  React.useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [containerId, envId]);

  return {
    lines,
    status,
    statusMessage,
    droppedCount,
    connect,
    disconnect,
    togglePause,
    clearLines,
    replaceLines,
  };
}
