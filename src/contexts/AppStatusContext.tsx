import * as React from 'react';
import { apiClient } from '@/lib/api-client';
import { useEnvironment } from '@/contexts/EnvironmentContext';
import {
  applyThemeToDocument,
  getStoredTheme,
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
  const [theme, setTheme] = React.useState<ThemePreference>(() => getStoredTheme());
  const [resolvedTheme, setResolvedTheme] = React.useState<'dark' | 'light'>(() =>
    applyThemeToDocument(getStoredTheme()),
  );
  const [refreshTick, setRefreshTick] = React.useState(0);
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  // Keep DOM class synchronized with theme preference & OS changes when 'system'
  React.useEffect(() => {
    setResolvedTheme(applyThemeToDocument(theme));
    persistThemeLocally(theme);

    if (theme !== 'system' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      setResolvedTheme(applyThemeToDocument('system'));
    };
    mql.addEventListener?.('change', onChange);
    return () => {
      mql.removeEventListener?.('change', onChange);
    };
  }, [theme]);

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
        setTheme(settingsRes.value.theme);
      }
    },
    [activeEnvId],
  );

  React.useEffect(() => {
    setDockerStatus(null);
    setHostname(null);
    void fetchCoreStatus(true, activeEnvId);
    const interval = window.setInterval(() => {
      void fetchCoreStatus(false, activeEnvId);
    }, 15000);
    return () => {
      window.clearInterval(interval);
    };
  }, [activeEnvId, fetchCoreStatus]);

  const applySettings = React.useCallback((next: AppSettings) => {
    setSettings(next);
    setTheme(next.theme);
  }, []);

  const setThemePreference = React.useCallback(
    async (next: ThemePreference, persistToBackend = false) => {
      setTheme(next);
      if (persistToBackend && settings) {
        const updated: AppSettings = { ...settings, theme: next };
        setSettings(updated);
        try {
          const saved = await apiClient.updateSettings(updated);
          setSettings(saved);
        } catch {
          // Keep local theme applied even if backend is offline
        }
      }
    },
    [settings],
  );

  const toggleTheme = React.useCallback(async () => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    await setThemePreference(next, true);
  }, [resolvedTheme, setThemePreference]);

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
