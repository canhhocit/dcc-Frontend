import * as React from 'react';
import { apiClient } from '@/lib/api-client';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import {
  applyThemeToDocument,
  persistThemeLocally,
} from '@/lib/theme';
import type { AppSettings, DockerStatus, SystemHealth, ThemePreference } from '@/types/api';

export type BackendConnectionState = 'loading' | 'online' | 'offline';

export interface AppStatusContextValue {
  backendState: BackendConnectionState;
  health: SystemHealth | null;
  dockerStatus: DockerStatus | null;
  hostname: string | null;
  settings: AppSettings | null;
  theme: ThemePreference;
  resolvedTheme: 'dark' | 'light';
  refreshTick: number;
  isRefreshing: boolean;
  setHostname: (hostname: string | null) => void;
  setDockerStatus: (status: DockerStatus | null) => void;
  applySettings: (settings: AppSettings) => void;
  toggleTheme: () => Promise<void>;
  setThemePreference: (next: ThemePreference, persistToBackend?: boolean) => Promise<void>;
  triggerGlobalRefresh: () => Promise<void>;
}

const AppStatusContext = React.createContext<AppStatusContextValue | null>(null);

export function AppStatusProvider({ children }: { children: React.ReactNode }) {
  const { activeEnvId } = useEnvironment();
  const [backendState, setBackendState] = React.useState<BackendConnectionState>('loading');
  const [health, setHealth] = React.useState<SystemHealth | null>(null);
  const [dockerStatus, setDockerStatus] = React.useState<DockerStatus | null>(null);
  const [hostname, setHostname] = React.useState<string | null>(null);
  const [settings, setSettings] = React.useState<AppSettings | null>(null);
  const [theme] = React.useState<ThemePreference>('light');
  const [resolvedTheme] = React.useState<'dark' | 'light'>(() => applyThemeToDocument('light'));
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  // Enforce light mode permanently
  React.useEffect(() => {
    applyThemeToDocument('light');
    persistThemeLocally('light');
  }, []);

  const fetchCoreStatus = React.useCallback(
    async (includeSettings = false, envId = activeEnvId) => {
      const [healthRes, dockerRes, overviewRes, settingsRes] = await Promise.allSettled([
        apiClient.getSystemHealth(),
        envId ? apiClient.getDockerStatus(envId) : Promise.reject(new Error('No active environment')),
        envId ? apiClient.getSystemOverview(envId) : Promise.reject(new Error('No active environment')),
        includeSettings ? apiClient.getSettings() : Promise.resolve(null),
      ]);

      if (healthRes.status === 'fulfilled') {
        setHealth(healthRes.value);
        setBackendState('online');
      } else {
        setHealth(null);
        setBackendState('offline');
      }

      if (dockerRes.status === 'fulfilled') {
        setDockerStatus(dockerRes.value);
      } else {
        setDockerStatus(null);
      }

      if (overviewRes.status === 'fulfilled' && overviewRes.value?.host?.hostname) {
        setHostname(overviewRes.value.host.hostname);
      } else {
        setHostname(null);
      }

      if (includeSettings && settingsRes.status === 'fulfilled' && settingsRes.value) {
        setSettings(settingsRes.value);
      }
    },
    [activeEnvId],
  );

  const fetchHealthOnly = React.useCallback(async () => {
    try {
      const h = await apiClient.getSystemHealth();
      setHealth(h);
      setBackendState('online');
    } catch {
      setHealth(null);
      setBackendState('offline');
    }
  }, []);

  React.useEffect(() => {
    setDockerStatus(null);
    setHostname(null);
    void fetchCoreStatus(true, activeEnvId);
    // Heartbeat checks only lightweight backend health (0 SSH calls) every 30s
    const interval = window.setInterval(() => {
      void fetchHealthOnly();
    }, 30000);
    return () => {
      window.clearInterval(interval);
    };
  }, [activeEnvId, fetchCoreStatus, fetchHealthOnly]);

  const applySettings = React.useCallback((next: AppSettings) => {
    setSettings(next);
  }, []);

  const setThemePreference = React.useCallback(async () => {
    applyThemeToDocument('light');
  }, []);

  const toggleTheme = React.useCallback(async () => {
    applyThemeToDocument('light');
  }, []);

  const triggerGlobalRefresh = React.useCallback(async () => {
    setIsRefreshing(true);
    try {
      await fetchCoreStatus(false);
      setRefreshTick((t) => t + 1);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchCoreStatus]);

  const value = React.useMemo<AppStatusContextValue>(
    () => ({
      backendState,
      health,
      dockerStatus,
      hostname,
      settings,
      theme,
      resolvedTheme,
      refreshTick,
      isRefreshing,
      setHostname,
      setDockerStatus,
      applySettings,
      toggleTheme,
      setThemePreference,
      triggerGlobalRefresh,
    }),
    [
      backendState,
      health,
      dockerStatus,
      hostname,
      settings,
      theme,
      resolvedTheme,
      refreshTick,
      isRefreshing,
      applySettings,
      toggleTheme,
      setThemePreference,
      triggerGlobalRefresh,
    ],
  );

  return <AppStatusContext.Provider value={value}>{children}</AppStatusContext.Provider>;
}

export function useAppStatus(): AppStatusContextValue {
  const ctx = React.useContext(AppStatusContext);
  if (!ctx) {
    throw new Error('useAppStatus must be used within AppStatusProvider');
  }
  return ctx;
}
