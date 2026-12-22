import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  authApi,
  setAccessToken,
  setCsrfToken,
  setUnauthorizedHandler,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Restore session on mount via HttpOnly refresh cookie (never stores tokens in LocalStorage)
  useEffect(() => {
    let active = true;
    setUnauthorizedHandler(() => {
      setUser(null);
      setAccessToken(null);
    });

    (async () => {
      try {
        const refreshedUser = await authApi.refresh();
        if (active && refreshedUser) {
          setUser(refreshedUser);
        } else {
          await authApi.csrf().catch(() => {});
        }
      } catch {
        // Guest session
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const applyAuthPayload = useCallback((data) => {
    if (data?.accessToken) setAccessToken(data.accessToken);
    if (data?.csrfToken) setCsrfToken(data.csrfToken);
    if (data?.user) setUser(data.user);
    return data?.user || null;
  }, []);

  const register = useCallback(
    async ({ fullName, email, phone, password }) => {
      const res = await authApi.register({ fullName, email, phone, password });
      return applyAuthPayload(res.data);
    },
    [applyAuthPayload]
  );

  const login = useCallback(
    async (identifier, password) => {
      const res = await authApi.login({ identifier, password });
      return applyAuthPayload(res.data);
    },
    [applyAuthPayload]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session regardless
    }
    setAccessToken(null);
    setCsrfToken(null);
    setUser(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await authApi.logoutAll();
    setAccessToken(null);
    setCsrfToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.me();
      if (res?.data?.user) setUser(res.data.user);
      if (res?.data?.csrfToken) setCsrfToken(res.data.csrfToken);
      return res?.data?.user || null;
    } catch {
      return null;
    }
  }, []);

  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const isBackoffice = isAdmin || isStaff;

  const hasPermission = useCallback(
    (perm) => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      if (user.role !== 'staff') return false;
      return Array.isArray(user.permissions) && user.permissions.includes(perm);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      authReady,
      isAuthenticated: Boolean(user),
      isAdmin,
      isStaff,
      isBackoffice,
      hasPermission,
      register,
      login,
      logout,
      logoutAll,
      refreshUser,
      setUser,
    }),
    [user, authReady, isAdmin, isStaff, isBackoffice, hasPermission, register, login, logout, logoutAll, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
