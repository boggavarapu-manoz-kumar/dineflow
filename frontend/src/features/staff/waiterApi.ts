import { apiRequest } from '@/lib/api/client';
import type { CustomerOrderResponse, OrderStatus } from '@/features/customer/customerApi';

export interface OrderAssignmentRecord {
  id: string;
  orderId: string;
  waiterId: string;
  assignedByUserId?: string;
  action: string;
  reason?: string | null;
  createdAt: string;
}

export const waiterApi = {
  getMyOrders: (): Promise<CustomerOrderResponse[]> =>
    apiRequest<CustomerOrderResponse[]>('/waiter/orders', { authMode: 'staff' }),

  getDispatchQueue: (): Promise<CustomerOrderResponse[]> =>
    apiRequest<CustomerOrderResponse[]>('/waiter/dispatch-queue', { authMode: 'staff' }),

  getMergedWaiterFloorOrders: async (): Promise<CustomerOrderResponse[]> => {
    const assigned = await waiterApi.getMyOrders();
    try {
      const dispatch = await waiterApi.getDispatchQueue();
      const map = new Map<string, CustomerOrderResponse>();
      for (const o of assigned) map.set(o.orderId, o);
      for (const o of dispatch) map.set(o.orderId, o);
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch {
      return assigned;
    }
  },

  assignOrder: (orderId: string, waiterId: string, reason?: string): Promise<CustomerOrderResponse> =>
    apiRequest<CustomerOrderResponse>(`/waiter/orders/${orderId}/assign`, {
      method: 'POST',
      authMode: 'staff',
      body: { waiterId, reason: reason || undefined },
    }),

  unassignOrder: (orderId: string, reason?: string): Promise<CustomerOrderResponse> => {
    const q = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return apiRequest<CustomerOrderResponse>(`/waiter/orders/${orderId}/assign${q}`, {
      method: 'DELETE',
      authMode: 'staff',
    });
  },

  getAssignmentHistory: (orderId: string): Promise<OrderAssignmentRecord[]> =>
    apiRequest<OrderAssignmentRecord[]>(`/waiter/orders/${orderId}/history`, { authMode: 'staff' }),

  transitionOrder: (
    orderId: string,
    targetStatus: OrderStatus,
    reason?: string
  ): Promise<CustomerOrderResponse> =>
    apiRequest<CustomerOrderResponse>(`/orders/${orderId}/transition`, {
      method: 'POST',
      authMode: 'staff',
      body: { targetStatus, reason: reason || undefined },
    }),
};
