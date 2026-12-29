'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from '@/services/api';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  demoLoginEnabled: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<User>;
  demoLogin: (role: 'admin' | 'student') => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  ensureSession: () => Promise<User | null>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [demoLoginEnabled, setDemoLoginEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const token = getStoredToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await authApi.me();
      setUser(res.user);
      setError(null);
    } catch {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        authApi
          .config()
          .then((cfg) => {
            if (active) setDemoLoginEnabled(cfg.demoLoginEnabled);
          })
          .catch(() => {
            if (active) setDemoLoginEnabled(false);
          });
        const token = getStoredToken();
        if (token) {
          const res = await authApi.me();
          if (active) setUser(res.user);
        }
      } catch {
        setStoredToken(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const ensureSession = useCallback(async (): Promise<User | null> => {
    if (user) return user;
    try {
      const token = getStoredToken();
      if (token) {
        const res = await authApi.me();
        setUser(res.user);
        return res.user;
      }
    } catch {
      setStoredToken(null);
    }

    try {
      const guest = await authApi.createGuest();
      setStoredToken(guest.token);
      setUser(guest.user);
      setError(null);
      return guest.user;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to CampusGPT server.');
      return null;
    }
  }, [user]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await authApi.login(email, password);
    setStoredToken(res.token);
    setUser(res.user);
    setError(null);
    return res.user;
  }, []);

  const demoLogin = useCallback(async (role: 'admin' | 'student'): Promise<User> => {
    const res = await authApi.demoLogin(role);
    setStoredToken(res.token);
    setUser(res.user);
    setError(null);
    return res.user;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<User> => {
      const res = await authApi.register(name, email, password);
      setStoredToken(res.token);
      setUser(res.user);
      setError(null);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors on logout
    }
    setStoredToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        demoLoginEnabled,
        loading,
        error,
        login,
        demoLogin,
        register,
        logout,
        ensureSession,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
