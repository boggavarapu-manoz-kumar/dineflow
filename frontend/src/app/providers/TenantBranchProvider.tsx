import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthProvider';
import { sessionStore } from '@/lib/auth/session';

interface TenantBranchContextValue {
  tenantId: string | null;
  branchId: string | null;
  canSwitchBranch: boolean;
  setActiveBranchId: (branchId: string | null) => void;
}

const TenantBranchContext = createContext<TenantBranchContextValue | null>(null);

export const TenantBranchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const canSwitchBranch = Boolean(
    user && (user.role === 'HOTEL_OWNER' || user.role === 'HOTEL_ADMIN')
  );

  const effectiveBranchId = canSwitchBranch
    ? selectedBranchId ?? user?.branchId ?? null
    : user?.branchId ?? null;

  useEffect(() => {
    sessionStore.setActiveBranchId(effectiveBranchId);
  }, [effectiveBranchId]);

  const setActiveBranchId = useCallback(
    (branchId: string | null) => {
      if (!canSwitchBranch) return;
      setSelectedBranchId(branchId);
    },
    [canSwitchBranch]
  );

  const value = useMemo<TenantBranchContextValue>(
    () => ({
      tenantId: user?.activeTenantId ?? null,
      branchId: effectiveBranchId,
      canSwitchBranch,
      setActiveBranchId,
    }),
    [user?.activeTenantId, effectiveBranchId, canSwitchBranch, setActiveBranchId]
  );

  return <TenantBranchContext.Provider value={value}>{children}</TenantBranchContext.Provider>;
};

export function useTenantBranch() {
  const ctx = useContext(TenantBranchContext);
  if (!ctx) throw new Error('useTenantBranch must be used within TenantBranchProvider');
  return ctx;
}
