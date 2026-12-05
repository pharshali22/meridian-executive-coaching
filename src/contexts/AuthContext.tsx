import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';
import type { UserProfile, UserRole } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshSession: () => Promise<UserProfile | null>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  getHomeRoute: (role?: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<UserProfile | null> => {
    const res = await authService.getSession();
    const nextUser = res?.user ?? null;
    setUser(nextUser);
    return nextUser;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await authService.getSession();
        if (active) setUser(res?.user ?? null);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const getHomeRoute = useCallback(
    (role?: UserRole): string => {
      const target = role ?? user?.role;
      if (target === 'admin') return '/admin/dashboard';
      if (target === 'coach') return '/coach/dashboard';
      return '/dashboard';
    },
    [user?.role],
  );

  return (
    <AuthContext.Provider value={{ user, loading, refreshSession, setUser, logout, getHomeRoute }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
