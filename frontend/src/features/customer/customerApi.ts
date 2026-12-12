import { API_BASE_URL, apiRequest } from '@/lib/api/client';
import { sessionStore } from '@/lib/auth/session';
import type { CustomerSessionResponse } from '@/types/api';

export interface CustomerCategory {
  id: string;
  name: string;
  description?: string | null;
  displayOrder?: number | null;
  iconName?: string | null;
  items: CustomerMenuItem[];
}

export interface CustomerVariant {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  isAvailable: boolean;
}

export interface CustomerOption {
  id: string;
  name: string;
  description?: string | null;
  additionalPrice: number;
  isAvailable: boolean;
}

export interface CustomerOptionGroup {
  id: string;
  name: string;
  description?: string | null;
  minSelections: number;
  maxSelections: number;
  isRequired: boolean;
  options: CustomerOption[];
}

export interface CustomerMenuItem {
  id: string;
  name: string;
  shortDescription?: string | null;
  detailedDescription?: string | null;
  effectivePrice: number;
  originalBasePrice?: number | null;
  isBranchPriceOverridden: boolean;
  dietaryClassification: string;
  preparationTimeMinutes?: number | null;
  isAvailable: boolean;
  primaryImageUrl?: string | null;
  imageUrls?: string[] | null;
  variants?: CustomerVariant[] | null;
  optionGroups?: CustomerOptionGroup[] | null;
}

export interface CustomerMenuResponse {
  tenantId: string;
  restaurantName: string;
  tableNumber: string;
  currencyCode: string;
  taxPercentage: number;
  serviceChargePercentage: number;
  categories: CustomerCategory[];
}

export interface AddCartItemRequest {
  menuItemId: string;
  variantId?: string | null;
  optionIds?: string[];
  quantity: number;
  specialInstructions?: string;
}

export interface CartResponse {
  cartId: string;
  tenantId: string;
  branchId?: string | null;
  customerSessionId: string;
  tableNumber: string;
  currencyCode: string;
  totalItemCount: number;
  subtotal: number;
  taxPercentage: number;
  taxAmount: number;
  serviceChargePercentage: number;
  serviceChargeAmount: number;
  grandTotal: number;
  items: Array<{
    cartItemId: string;
    menuItemId: string;
    itemName: string;
    variantId?: string | null;
    variantName?: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    specialInstructions?: string | null;
    isAvailable: boolean;
    selectedOptions: Array<{
      optionId: string;
      optionName: string;
      additionalPrice: number;
    }>;
  }>;
}

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY'
  | 'SERVED'
  | 'CANCELLED';

export interface CustomerOrderResponse {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  tenantId: string;
  branchId?: string | null;
  tableNumber: string;
  currencyCode: string;
  totalItemCount: number;
  subtotal: number;
  taxPercentage: number;
  taxAmount: number;
  serviceChargePercentage: number;
  serviceChargeAmount: number;
  grandTotal: number;
  specialNotes?: string | null;
  assignedWaiterId?: string | null;
  createdAt: string;
  items: Array<{
    itemId: string;
    menuItemId: string;
    itemName: string;
    variantId?: string | null;
    variantName?: string | null;
    quantity: number;
    baseUnitPrice: number;
    optionsUnitPrice: number;
    effectiveUnitPrice: number;
    lineTotal: number;
    specialInstructions?: string | null;
    options: Array<{
      optionId: string;
      optionName: string;
      priceContribution: number;
    }>;
  }>;
}

export interface CustomerBillResponse {
  id: string;
  billNumber: string;
  tableNumber: string;
  status: string;
  currencyCode: string;
  subtotal: number;
  discountAmount: number;
  taxPercentage: number;
  taxAmount: number;
  serviceChargePercentage: number;
  serviceChargeAmount: number;
  grandTotal: number;
  paidAmount: number;
  outstandingBalance: number;
  issuedAt?: string | null;
  paidAt?: string | null;
  orderNumbers: string[];
}

export interface LocalDemoQrResponse {
  tenantId: string;
  branchId: string;
  restaurantName: string;
  tableNumber: string;
  entryToken: string;
}

export const customerApi = {
  startSession: async (payload: {
    name: string;
    mobileNumber: string;
    signedEntryToken: string;
  }): Promise<CustomerSessionResponse> => {
    const res = await apiRequest<CustomerSessionResponse>('/customer-sessions', {
      method: 'POST',
      authMode: 'none',
      body: payload,
    });
    sessionStore.setGuestToken(res.guestToken);
    return res;
  },

  getMenu: (): Promise<CustomerMenuResponse> =>
    apiRequest<CustomerMenuResponse>('/customer/menu', { authMode: 'guest' }),

  getCart: (): Promise<CartResponse> =>
    apiRequest<CartResponse>('/customer/cart', { authMode: 'guest' }),

  addCartItem: (payload: AddCartItemRequest): Promise<CartResponse> =>
    apiRequest<CartResponse>('/customer/cart/items', {
      method: 'POST',
      authMode: 'guest',
      body: payload,
    }),

  updateCartItemQuantity: (cartItemId: string, quantity: number): Promise<CartResponse> =>
    apiRequest<CartResponse>(`/customer/cart/items/${cartItemId}`, {
      method: 'PATCH',
      authMode: 'guest',
      body: { quantity },
    }),

  removeCartItem: (cartItemId: string): Promise<CartResponse> =>
    apiRequest<CartResponse>(`/customer/cart/items/${cartItemId}`, {
      method: 'DELETE',
      authMode: 'guest',
    }),

  clearCart: (): Promise<CartResponse> =>
    apiRequest<CartResponse>('/customer/cart', {
      method: 'DELETE',
      authMode: 'guest',
    }),

  submitOrder: (
    payload: { specialNotes?: string; expectedGrandTotal?: number },
    idempotencyKey: string
  ): Promise<CustomerOrderResponse> =>
    apiRequest<CustomerOrderResponse>('/customer/orders', {
      method: 'POST',
      authMode: 'guest',
      idempotencyKey,
      body: payload,
    }),

  getOrders: (): Promise<CustomerOrderResponse[]> =>
    apiRequest<CustomerOrderResponse[]>('/customer/orders', { authMode: 'guest' }),

  getOrder: (orderId: string): Promise<CustomerOrderResponse> =>
    apiRequest<CustomerOrderResponse>(`/customer/orders/${orderId}`, { authMode: 'guest' }),

  cancelOrder: (orderId: string, reason?: string): Promise<CustomerOrderResponse> =>
    apiRequest<CustomerOrderResponse>(`/customer/orders/${orderId}/cancel`, {
      method: 'POST',
      authMode: 'guest',
      body: reason ? { reason } : {},
    }),

  getCurrentBill: (): Promise<CustomerBillResponse> =>
    apiRequest<CustomerBillResponse>('/customer/bills/current', { authMode: 'guest' }),

  getLocalDemoQr: (): Promise<LocalDemoQrResponse> =>
    apiRequest<LocalDemoQrResponse>('/health/local-demo', { authMode: 'none' }),
};

export function formatMoney(amount: number, currencyCode = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currencyCode || 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currencyCode} ${Number(amount).toFixed(2)}`;
  }
}

export function resolvePublicImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}
