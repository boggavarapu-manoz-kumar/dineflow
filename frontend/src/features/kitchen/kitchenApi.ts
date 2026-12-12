import { apiRequest } from '@/lib/api/client';
import type { OrderStatus } from '@/features/customer/customerApi';

export interface KitchenOrderItem {
  itemId: string;
  itemName: string;
  variantName?: string | null;
  quantity: number;
  specialInstructions?: string | null;
  options: string[];
}

export interface KitchenOrderTicket {
  orderId: string;
  orderNumber: string;
  tableNumber: string;
  status: OrderStatus;
  branchId?: string | null;
  totalItemCount: number;
  specialNotes?: string | null;
  createdAt: string;
  acceptedAt?: string | null;
  items: KitchenOrderItem[];
}

export const kitchenApi = {
  getQueue: (): Promise<KitchenOrderTicket[]> =>
    apiRequest<KitchenOrderTicket[]>('/kitchen/queue', { authMode: 'staff' }),

  startPreparing: (orderId: string, note?: string) =>
    apiRequest(`/kitchen/orders/${orderId}/prepare`, {
      method: 'POST',
      authMode: 'staff',
      body: note ? { note } : {},
    }),

  markReady: (orderId: string, note?: string) =>
    apiRequest(`/kitchen/orders/${orderId}/ready`, {
      method: 'POST',
      authMode: 'staff',
      body: note ? { note } : {},
    }),
};
