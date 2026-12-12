import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest, setSessionExpiredHandler } from '@/lib/api/client';
import { sessionStore } from '@/lib/auth/session';
import { hasAnyPermission, hasPermission } from '@/lib/permissions/rbac';
import type { LoginResponse, UserProfile } from '@/types/api';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (identifier: string, password: string, tenantId?: string | null) => Promise<UserProfile>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshSession: () => Promise<UserProfile | null>;
  clearSessionExpired: () => void;
  hasPermission: (perm: string) => boolean;
  hasAnyPermission: (perms: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{
  children: React.ReactNode;
  skipInitialRefresh?: boolean;
}> = ({ children, skipInitialRefresh = false }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(!skipInitialRefresh);
  const [sessionExpired, setSessionExpired] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearScheduledRefresh = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const res = await apiRequest<LoginResponse>('/auth/refresh', {
        method: 'POST',
        authMode: 'none',
        includeCredentials: true,
        skipRefreshRetry: true,
      });
      sessionStore.setStaffToken(res.accessToken);
      setUser(res.user);
      setSessionExpired(false);
      return res.user;
    } catch {
      sessionStore.clearStaff();
      setUser(null);
      return null;
    }
  }, []);

  const scheduleProactiveRefresh = useCallback(
    (expiresInSeconds?: number) => {
      clearScheduledRefresh();
      if (!expiresInSeconds || expiresInSeconds <= 90) return;
      const delayMs = Math.max(30_000, (expiresInSeconds - 60) * 1000);
      refreshTimerRef.current = setTimeout(() => {
        refreshSession().then((u) => {
          if (!u) setSessionExpired(true);
        });
      }, delayMs);
    },
    [clearScheduledRefresh, refreshSession]
  );

  // Register global 401 session-expired callback from API client
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearScheduledRefresh();
      setUser(null);
      setSessionExpired(true);
    });
    return () => {
      setSessionExpiredHandler(null);
      clearScheduledRefresh();
    };
  }, [clearScheduledRefresh]);

  // Initial silent session restoration via HttpOnly __Host-DineFlow-RT cookie
  useEffect(() => {
    if (skipInitialRefresh) return;
    let active = true;
    apiRequest<LoginResponse>('/auth/refresh', {
      method: 'POST',
      authMode: 'none',
      includeCredentials: true,
      skipRefreshRetry: true,
    })
      .then((res) => {
        if (!active) return;
        sessionStore.setStaffToken(res.accessToken);
        setUser(res.user);
        setSessionExpired(false);
        scheduleProactiveRefresh(res.expiresIn);
      })
      .catch(() => {
        if (!active) return;
        sessionStore.clearStaff();
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [skipInitialRefresh, scheduleProactiveRefresh]);

  const login = useCallback(
    async (identifier: string, password: string, tenantId: string | null = null) => {
      const res = await apiRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        authMode: 'none',
        includeCredentials: true,
        body: { identifier, password, tenantId },
      });
      sessionStore.setStaffToken(res.accessToken);
      setUser(res.user);
      setSessionExpired(false);
      scheduleProactiveRefresh(res.expiresIn);
      return res.user;
    },
    [scheduleProactiveRefresh]
  );

  const logout = useCallback(async () => {
    clearScheduledRefresh();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        authMode: 'none',
        includeCredentials: true,
      });
    } finally {
      sessionStore.clearStaff();
      setUser(null);
      setSessionExpired(false);
    }
  }, [clearScheduledRefresh]);

  const logoutAll = useCallback(async () => {
    clearScheduledRefresh();
    try {
      await apiRequest('/auth/logout-all', {
        method: 'POST',
        authMode: 'staff',
        includeCredentials: true,
      });
    } finally {
      sessionStore.clearStaff();
      setUser(null);
      setSessionExpired(false);
    }
  }, [clearScheduledRefresh]);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && sessionStore.getStaffToken()),
      isLoading,
      sessionExpired,
      login,
      logout,
      logoutAll,
      refreshSession,
      clearSessionExpired,
      hasPermission: (perm: string) => hasPermission(user, perm),
      hasAnyPermission: (perms: string[]) => hasAnyPermission(user, perms),
    }),
    [
      user,
      isLoading,
      sessionExpired,
      login,
      logout,
      logoutAll,
      refreshSession,
      clearSessionExpired,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
