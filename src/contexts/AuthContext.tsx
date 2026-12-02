import * as React from 'react';
import { apiClient, getAuthToken, setAuthToken } from '@/lib/api-client';
import type { AuthUserDto } from '@/types/api';

export interface AuthContextValue {
  user: AuthUserDto | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AuthUserDto>;
  register: (username: string, password: string, email?: string) => Promise<AuthUserDto>;
  logout: () => void;
}

const AuthContext = React.createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: false,
  login: async () => {
    throw new Error('AuthProvider not mounted');
  },
  register: async () => {
    throw new Error('AuthProvider not mounted');
  },
  logout: () => undefined,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = React.useState<string | null>(() => getAuthToken());
  const [user, setUser] = React.useState<AuthUserDto | null>(null);
  const [loading, setLoading] = React.useState<boolean>(() => Boolean(getAuthToken()));

  React.useEffect(() => {
    let active = true;
    const currentToken = getAuthToken();
    if (!currentToken) {
      setLoading(false);
      return;
    }
    apiClient
      .getCurrentUser()
      .then((me) => {
        if (active) {
          setUser(me);
        }
      })
      .catch(() => {
        if (active) {
          setAuthToken(null);
          setTokenState(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    const handleUnauthorized = () => {
      setAuthToken(null);
      setTokenState(null);
      setUser(null);
    };
    window.addEventListener('dcc:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('dcc:unauthorized', handleUnauthorized);
  }, []);

  const login = React.useCallback(async (username: string, password: string) => {
    const res = await apiClient.login(username, password);
    setAuthToken(res.token);
    setTokenState(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = React.useCallback(async (username: string, password: string, email?: string) => {
    const res = await apiClient.register(username, password, email);
    setAuthToken(res.token);
    setTokenState(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = React.useCallback(() => {
    setAuthToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({ user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return React.useContext(AuthContext);
}
