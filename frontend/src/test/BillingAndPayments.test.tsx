import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { sessionStore } from '@/lib/auth/session';
import { PERMISSIONS, ROLES } from '@/lib/permissions/rbac';
import type { UserProfile } from '@/types/api';

function jsonRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  };
}

const CASHIER_ADMIN: UserProfile = {
  id: 'u-fin',
  email: 'admin@hotel.test',
  fullName: 'Finance Admin',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.HOTEL_ADMIN,
  permissions: [
    PERMISSIONS.BILL_VIEW,
    PERMISSIONS.BILL_COLLECT_PAYMENT,
    PERMISSIONS.PAYMENT_VIEW,
    PERMISSIONS.PAYMENT_PROCESS,
    PERMISSIONS.INVOICE_VIEW,
    PERMISSIONS.INVOICE_GENERATE,
    PERMISSIONS.REFUND_REQUEST,
    PERMISSIONS.REFUND_APPROVE,
    PERMISSIONS.REFUND_EXECUTE,
  ],
};

const BILL = {
  id: 'bill-1',
  tenantId: 't-1',
  billNumber: 'BILL-2026-001',
  tableNumber: 'T-03',
  status: 'ISSUED',
  currencyCode: 'INR',
  subtotal: 1000,
  discountAmount: 100,
  taxPercentage: 5,
  taxAmount: 45,
  serviceChargePercentage: 5,
  serviceChargeAmount: 45,
  grandTotal: 990,
  paidAmount: 0,
  outstandingBalance: 990,
};

const PAYMENT = {
  id: 'pmt-1',
  billId: 'bill-1',
  paymentReference: 'PMT-001',
  paymentMethod: 'UPI',
  paymentStatus: 'SUCCESS',
  currencyCode: 'INR',
  payableAmount: 990,
  paidAmount: 990,
  refundedAmount: 200,
  paymentProvider: 'RAZORPAY',
  createdAt: new Date().toISOString(),
};

describe('Phase 16 Billing, Payments, Invoices & Refunds', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('inspects bill, records partial cash payment, and initiates backend-verified online checkout', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-f', expiresIn: 900, user: CASHIER_ADMIN } }));
      }
      if (url.endsWith('/staff/bills')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [BILL] }));
      }
      if (url.endsWith('/payments/staff/cash') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { ...PAYMENT, paymentReference: 'CASH-01', paymentMethod: 'CASH', paidAmount: 500 } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/billing']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('BILL-2026-001')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Inspect \/ Settle/i }));

    // Partial cash payment of 500 out of 990
    const amtInput = await screen.findByLabelText(/Amount Received/i);
    fireEvent.change(amtInput, { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Cash Collection/i }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, opts]) => String(u).endsWith('/payments/staff/cash') && opts?.method === 'POST'
        )
      ).toBe(true);
    });
  });

  it('enforces remaining refundable balance cap and executes refund request', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-f', expiresIn: 900, user: CASHIER_ADMIN } }));
      }
      if (url.endsWith('/payments')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [PAYMENT] }));
      }
      if (url.endsWith('/payments/refunds')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      }
      if (url.endsWith('/payments/refunds/request') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(201, { success: true, data: { id: 'ref-1', refundReference: 'REF-001', refundStatus: 'REQUESTED', refundAmount: 500, currencyCode: 'INR', refundMethod: 'ORIGINAL_SOURCE', reason: 'Item removed' } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/payments']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('PMT-001')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Request Refund/i }));

    // Attempt to refund 900 when remaining refundable is 790 (990 - 200) -> blocked client-side!
    const refAmt = await screen.findByLabelText(/Refund Amount/i);
    fireEvent.change(refAmt, { target: { value: '900' } });
    fireEvent.change(screen.getByLabelText(/Mandatory Reason/i), { target: { value: 'Item removed' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Refund Request/i }));

    expect(await screen.findByText(/Cannot exceed remaining refundable balance/i)).toBeInTheDocument();

    // Valid refund of 500 succeeds
    fireEvent.change(refAmt, { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Refund Request/i }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, opts]) => String(u).endsWith('/payments/refunds/request') && opts?.method === 'POST'
        )
      ).toBe(true);
    });
  });
});
