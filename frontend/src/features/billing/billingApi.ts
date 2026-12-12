import { API_BASE_URL, apiRequest } from '@/lib/api/client';
import { sessionStore } from '@/lib/auth/session';

export interface StaffBillRecord {
  id: string;
  tenantId: string;
  branchId?: string | null;
  billNumber: string;
  tableNumber?: string | null;
  status: string;
  currencyCode: string;
  restaurantName?: string | null;
  branchName?: string | null;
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
  orderNumbers?: string[];
  items?: Array<{
    id: string;
    itemName: string;
    variantName?: string | null;
    quantity: number;
    lineTotal: number;
  }>;
}

export interface InvoiceRecord {
  id: string;
  billId: string;
  invoiceNumber: string;
  status: string;
  customerName?: string | null;
  restaurantName?: string | null;
  taxRegistrationNumber?: string | null;
  branchName?: string | null;
  currencyCode: string;
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxPercentage: number;
  taxAmount: number;
  serviceChargeAmount: number;
  grandTotal: number;
  paidAmount: number;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  issuedAt?: string | null;
  pdfDownloadUrl?: string | null;
}

export interface PaymentRecord {
  id: string;
  billId: string;
  paymentReference: string;
  paymentMethod: string;
  paymentStatus: string;
  currencyCode: string;
  payableAmount: number;
  paidAmount: number;
  refundedAmount: number;
  paymentProvider?: string | null;
  providerPaymentId?: string | null;
  providerOrderId?: string | null;
  clientRedirectUrl?: string | null;
  notes?: string | null;
  settledAt?: string | null;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  paymentId: string;
  billId: string;
  refundReference: string;
  refundAmount: number;
  currencyCode: string;
  refundMethod: string;
  refundStatus: string;
  reason: string;
  providerRefundId?: string | null;
  failureMessage?: string | null;
  approvedByUserId?: string | null;
  settledAt?: string | null;
  createdAt: string;
}

export const billingApi = {
  // Bills
  listBills: (): Promise<StaffBillRecord[]> =>
    apiRequest<StaffBillRecord[]>('/staff/bills', { authMode: 'staff' }),

  getBill: (billId: string): Promise<StaffBillRecord> =>
    apiRequest<StaffBillRecord>(`/staff/bills/${billId}`, { authMode: 'staff' }),

  generateBill: (orderIds: string[]): Promise<StaffBillRecord> =>
    apiRequest<StaffBillRecord>('/staff/bills/generate', {
      method: 'POST',
      authMode: 'staff',
      body: { orderIds },
    }),

  voidBill: (billId: string, reason: string): Promise<StaffBillRecord> =>
    apiRequest<StaffBillRecord>(`/staff/bills/${billId}/void`, {
      method: 'POST',
      authMode: 'staff',
      body: { reason },
    }),

  // Invoices
  listInvoices: (): Promise<InvoiceRecord[]> =>
    apiRequest<InvoiceRecord[]>('/staff/invoices', { authMode: 'staff' }),

  generateInvoice: (billId: string): Promise<InvoiceRecord> =>
    apiRequest<InvoiceRecord>('/staff/invoices/generate', {
      method: 'POST',
      authMode: 'staff',
      body: { billId },
    }),

  downloadInvoicePdf: async (invoiceId: string, invoiceNumber: string): Promise<void> => {
    const token = sessionStore.getStaffToken();
    const res = await fetch(`${API_BASE_URL}/staff/invoices/${invoiceId}/pdf`, {
      method: 'GET',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) throw new Error(`Unable to download invoice PDF (HTTP ${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoiceNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  // Payments
  listPayments: (): Promise<PaymentRecord[]> =>
    apiRequest<PaymentRecord[]>('/payments', { authMode: 'staff' }),

  getPayment: (paymentId: string): Promise<PaymentRecord> =>
    apiRequest<PaymentRecord>(`/payments/${paymentId}`, { authMode: 'staff' }),

  recordCashPayment: (
    billId: string,
    amountReceived: number,
    notes?: string
  ): Promise<PaymentRecord> =>
    apiRequest<PaymentRecord>('/payments/staff/cash', {
      method: 'POST',
      authMode: 'staff',
      body: { billId, amountReceived, notes: notes || 'Counter cash payment' },
    }),

  initiateOnlinePayment: (payload: {
    billId: string;
    paymentMethod: 'UPI' | 'CARD' | 'ONLINE';
    amount?: number;
    notes?: string;
    returnUrl?: string;
  }): Promise<PaymentRecord> =>
    apiRequest<PaymentRecord>('/payments/initiate', {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  // Refunds
  listRefunds: (): Promise<RefundRecord[]> =>
    apiRequest<RefundRecord[]>('/payments/refunds', { authMode: 'staff' }),

  requestRefund: (payload: {
    paymentId: string;
    amount: number;
    refundMethod: 'ORIGINAL_SOURCE' | 'CASH';
    reason: string;
  }): Promise<RefundRecord> =>
    apiRequest<RefundRecord>('/payments/refunds/request', {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  approveRefund: (refundId: string): Promise<RefundRecord> =>
    apiRequest<RefundRecord>(`/payments/refunds/${refundId}/approve`, {
      method: 'POST',
      authMode: 'staff',
    }),

  executeRefund: (refundId: string): Promise<RefundRecord> =>
    apiRequest<RefundRecord>(`/payments/refunds/${refundId}/execute`, {
      method: 'POST',
      authMode: 'staff',
    }),
};
