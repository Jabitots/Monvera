import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useToast } from './useToast';
import {
  authApi,
  clearStoredToken,
  extractApiError,
  getStoredToken,
  setStoredToken,
} from '../services/api';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (
    email: string,
    password: string,
    remember?: boolean,
    onBeforeCommit?: () => Promise<void>
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateAuthenticatedUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { notify } = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) await authApi.logout();
    } finally {
      clearStoredToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredToken();
      setUser(null);
    };
    window.addEventListener('verdant:unauthorized', handleUnauthorized);

    if (!getStoredToken()) {
      setLoading(false);
      return () => {
        window.removeEventListener('verdant:unauthorized', handleUnauthorized);
      };
    }

    let active = true;
    authApi
      .me()
      .then((authenticatedUser) => {
        if (active) setUser(authenticatedUser);
      })
      .catch((error: unknown) => {
        const info = extractApiError(error);
        if (info.status !== 401) notify(info.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener('verdant:unauthorized', handleUnauthorized);
    };
  }, [notify]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      remember = true,
      onBeforeCommit?: () => Promise<void>
    ) => {
      const authenticated = await authApi.login({ email, password });
      if (onBeforeCommit) {
        await onBeforeCommit();
      }
      setStoredToken(authenticated.token, remember);
      setUser(authenticated.user);
    },
    []
  );

  const updateAuthenticatedUser = useCallback((updatedUser: AuthUser) => {
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, updateAuthenticatedUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
