import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useTenantBranch } from '@/app/providers/TenantBranchProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { useRealtimeTopic, type ConnectionState, type RealtimeEvent } from '@/lib/realtime/useRealtimeTopic';

export interface OperationalNotification {
  id: string;
  eventType: string;
  title: string;
  summary: string;
  receivedAt: string;
  read: boolean;
}

interface NotificationCenterValue {
  notifications: OperationalNotification[];
  unreadCount: number;
  connectionState: ConnectionState;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  pushNotification: (event: RealtimeEvent) => void;
}

const NotificationCenterContext = createContext<NotificationCenterValue | null>(null);

function formatEventTitle(type: string): string {
  return type
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const NotificationCenterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, hasAnyPermission } = useAuth();
  const { tenantId, branchId } = useTenantBranch();
  const [notifications, setNotifications] = useState<OperationalNotification[]>([]);

  const topics = useMemo(() => {
    if (!isAuthenticated || !tenantId || !branchId) return [];
    const list: string[] = [];
    if (hasAnyPermission([PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW])) {
      list.push(`/topic/tenant/${tenantId}/branch/${branchId}/waiter`);
    }
    if (hasAnyPermission([PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.ORDER_MANAGE])) {
      list.push(`/topic/tenant/${tenantId}/branch/${branchId}/kitchen`);
    }
    if (hasAnyPermission([PERMISSIONS.PAYMENT_VIEW, PERMISSIONS.BILL_VIEW])) {
      list.push(`/topic/tenant/${tenantId}/branch/${branchId}/cashier`);
    }
    return list;
  }, [isAuthenticated, tenantId, branchId, hasAnyPermission]);

  const pushNotification = useCallback((evt: RealtimeEvent) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === evt.eventId)) return prev;
      const summary =
        typeof evt.payload?.orderNumber === 'string'
          ? `Order ${evt.payload.orderNumber} updated`
          : typeof evt.payload?.paymentReference === 'string'
            ? `Payment ${evt.payload.paymentReference} updated`
            : 'Real-time operational update received';
      return [
        {
          id: evt.eventId,
          eventType: evt.eventType,
          title: formatEventTitle(evt.eventType),
          summary,
          receivedAt: new Date().toISOString(),
          read: false,
        },
        ...prev.slice(0, 29),
      ];
    });
  }, []);

  const connectionState = useRealtimeTopic(
    topics,
    topics.length > 0,
    'staff',
    pushNotification
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<NotificationCenterValue>(
    () => ({
      notifications,
      unreadCount,
      connectionState,
      markAsRead,
      markAllRead,
      pushNotification,
    }),
    [notifications, unreadCount, connectionState, markAsRead, markAllRead, pushNotification]
  );

  return (
    <NotificationCenterContext.Provider value={value}>
      {children}
    </NotificationCenterContext.Provider>
  );
};

export function useNotificationCenter() {
  const ctx = useContext(NotificationCenterContext);
  if (!ctx) throw new Error('useNotificationCenter must be used within NotificationCenterProvider');
  return ctx;
}
