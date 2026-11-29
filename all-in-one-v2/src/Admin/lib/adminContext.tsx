import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  AdminPermission,
  getAdminToken,
  PublicAdminDto,
  setAdminToken,
} from '@/src/lib/adminApi';

interface AdminContextValue {
  admin: PublicAdminDto | null;
  loading: boolean;
  needsBootstrap: boolean;
  hasPermission: (perm: AdminPermission) => boolean;
  login: (email: string, password: string) => Promise<void>;
  bootstrap: (payload: { name: string; email: string; phone: string; password: string }) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<PublicAdminDto | null>(null);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const boot = await adminApi.bootstrapStatus();
      setNeedsBootstrap(boot.needsBootstrap);
      if (getAdminToken()) {
        const res = await adminApi.me();
        setAdmin(res.admin);
      } else {
        setAdmin(null);
      }
    } catch {
      setAdminToken(null);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await adminApi.login({ email, password });
    setAdmin(res.admin);
    setNeedsBootstrap(false);
  }, []);

  const bootstrap = useCallback(
    async (payload: { name: string; email: string; phone: string; password: string }) => {
      const res = await adminApi.bootstrap(payload);
      setAdmin(res.admin);
      setNeedsBootstrap(false);
    },
    []
  );

  const logout = useCallback(() => {
    setAdminToken(null);
    setAdmin(null);
  }, []);

  const hasPermission = useCallback(
    (perm: AdminPermission) => {
      if (!admin) return false;
      return admin.permissions.includes(perm);
    },
    [admin]
  );

  return (
    <AdminContext.Provider
      value={{ admin, loading, needsBootstrap, hasPermission, login, bootstrap, logout, refreshMe }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminProvider');
  return ctx;
}
