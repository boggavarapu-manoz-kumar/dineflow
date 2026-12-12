import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { sessionStore } from '@/lib/auth/session';
import type { CustomerSessionResponse } from '@/types/api';

interface CustomerSessionContextValue {
  session: CustomerSessionResponse | null;
  hasActiveSession: boolean;
  setSession: (session: CustomerSessionResponse | null) => void;
  clearSession: () => void;
}

const CustomerSessionContext = createContext<CustomerSessionContextValue | null>(null);

export const CustomerSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSessionState] = useState<CustomerSessionResponse | null>(null);

  const setSession = useCallback((next: CustomerSessionResponse | null) => {
    setSessionState(next);
    sessionStore.setGuestToken(next?.guestToken ?? null);
  }, []);

  const clearSession = useCallback(() => {
    setSessionState(null);
    sessionStore.clearGuest();
  }, []);

  const hasActiveSession = useMemo(() => {
    if (!sessionStore.getGuestToken()) return false;
    if (session?.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
      return false;
    }
    return true;
  }, [session]);

  const value = useMemo(
    () => ({ session, hasActiveSession, setSession, clearSession }),
    [session, hasActiveSession, setSession, clearSession]
  );

  return (
    <CustomerSessionContext.Provider value={value}>{children}</CustomerSessionContext.Provider>
  );
};

export function useCustomerSession() {
  const ctx = useContext(CustomerSessionContext);
  if (!ctx) throw new Error('useCustomerSession must be used within CustomerSessionProvider');
  return ctx;
}
