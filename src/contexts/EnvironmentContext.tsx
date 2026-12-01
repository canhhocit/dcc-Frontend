import * as React from 'react';
import { apiClient } from '@/lib/api-client';
import type { EnvironmentDto } from '@/types/api';

export const LOCAL_ENVIRONMENT_ID = 'local';
export const ACTIVE_ENV_STORAGE_KEY = 'dcc.activeEnvId';

export const DEFAULT_LOCAL_ENVIRONMENT: EnvironmentDto = {
  id: LOCAL_ENVIRONMENT_ID,
  name: 'Local Machine',
  type: 'LOCAL',
  host: '127.0.0.1',
  port: null,
  username: null,
  authType: 'NONE',
  keyPath: null,
  hostFingerprint: null,
  dockerEnabled: true,
  jumpEnvId: null,
  pinnedServices: [],
  healthCheckUrl: null,
  hasSecret: false,
  hasPassphrase: false,
  isDefault: true,
  createdAt: null,
  updatedAt: null,
};

export interface EnvironmentContextValue {
  environments: EnvironmentDto[];
  activeEnvId: string;
  activeEnv: EnvironmentDto;
  setActiveEnvId: (envId: string) => void;
  refreshEnvironments: () => Promise<EnvironmentDto[]>;
  loading: boolean;
}

const DEFAULT_CONTEXT_VALUE: EnvironmentContextValue = {
  environments: [DEFAULT_LOCAL_ENVIRONMENT],
  activeEnvId: LOCAL_ENVIRONMENT_ID,
  activeEnv: DEFAULT_LOCAL_ENVIRONMENT,
  setActiveEnvId: () => undefined,
  refreshEnvironments: async () => [DEFAULT_LOCAL_ENVIRONMENT],
  loading: false,
};

const EnvironmentContext = React.createContext<EnvironmentContextValue>(DEFAULT_CONTEXT_VALUE);

function readStoredEnvId(): string {
  try {
    const saved = window.localStorage.getItem(ACTIVE_ENV_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim();
    }
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
  return LOCAL_ENVIRONMENT_ID;
}

function persistEnvId(envId: string): void {
  try {
    window.localStorage.setItem(ACTIVE_ENV_STORAGE_KEY, envId);
  } catch {
    // Ignore storage errors
  }
}

export function EnvironmentProvider({ children }: { children: React.ReactNode }) {
  const [environments, setEnvironments] = React.useState<EnvironmentDto[]>([
    DEFAULT_LOCAL_ENVIRONMENT,
  ]);
  const [activeEnvId, setActiveEnvIdState] = React.useState<string>(() => readStoredEnvId());
  const [loading, setLoading] = React.useState<boolean>(true);

  const setActiveEnvId = React.useCallback((nextId: string) => {
    const normalized = nextId.trim() || LOCAL_ENVIRONMENT_ID;
    setActiveEnvIdState(normalized);
    persistEnvId(normalized);
  }, []);

  const refreshEnvironments = React.useCallback(async (): Promise<EnvironmentDto[]> => {
    try {
      const list = await apiClient.getEnvironments();
      const normalizedList = list.length > 0 ? list : [DEFAULT_LOCAL_ENVIRONMENT];
      setEnvironments(normalizedList);
      setActiveEnvIdState((current) => {
        const exists = normalizedList.some((env) => env.id === current);
        if (!exists) {
          persistEnvId(LOCAL_ENVIRONMENT_ID);
          return LOCAL_ENVIRONMENT_ID;
        }
        return current;
      });
      return normalizedList;
    } catch {
      setEnvironments((prev) => (prev.length > 0 ? prev : [DEFAULT_LOCAL_ENVIRONMENT]));
      return [DEFAULT_LOCAL_ENVIRONMENT];
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshEnvironments();
  }, [refreshEnvironments]);

  const activeEnv = React.useMemo(() => {
    return (
      environments.find((env) => env.id === activeEnvId) ??
      environments.find((env) => env.id === LOCAL_ENVIRONMENT_ID) ??
      DEFAULT_LOCAL_ENVIRONMENT
    );
  }, [activeEnvId, environments]);

  const value = React.useMemo<EnvironmentContextValue>(
    () => ({
      environments,
      activeEnvId: activeEnv.id,
      activeEnv,
      setActiveEnvId,
      refreshEnvironments,
      loading,
    }),
    [environments, activeEnv, setActiveEnvId, refreshEnvironments, loading],
  );

  return <EnvironmentContext.Provider value={value}>{children}</EnvironmentContext.Provider>;
}

export function useEnvironment(): EnvironmentContextValue {
  return React.useContext(EnvironmentContext);
}
