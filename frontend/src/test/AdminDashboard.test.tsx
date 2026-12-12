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

const OWNER_USER: UserProfile = {
  id: 'u-owner',
  email: 'owner@grandpalace.com',
  fullName: 'Vikram Oberoi',
  status: 'ACTIVE',
  activeTenantId: 'tenant-1',
  branchId: null,
  role: ROLES.HOTEL_OWNER,
  permissions: [
    PERMISSIONS.REPORT_FINANCIAL_VIEW,
    PERMISSIONS.ORDER_VIEW,
    PERMISSIONS.MENU_MANAGE,
    PERMISSIONS.BILL_VIEW,
    PERMISSIONS.PAYMENT_VIEW,
  ],
};

const SAMPLE_REPORT = {
  tenantId: 'tenant-1',
  branchId: null,
  periodType: 'DAILY',
  fromDate: '2026-12-12',
  toDate: '2026-12-12',
  currencyCode: 'INR',
  billCount: 14,
  grossSales: 18500,
  discountTotal: 500,
  netSales: 18000,
  serviceChargeTotal: 900,
  taxTotal: 900,
  totalBillValue: 19800,
  averageBillValue: 1414.28,
  outstandingBillCount: 1,
  outstandingBalance: 1200,
  confirmedCollectionTotal: 18600,
  cashCollectionTotal: 8600,
  onlineCollectionTotal: 10000,
  refundCount: 0,
  refundTotal: 0,
  netConfirmedCollection: 18600,
  totalOrderCount: 18,
  totalOrderValue: 19800,
  cancelledOrderCount: 1,
  cancelledOrderValue: 450,
  paymentMethodBreakdown: [],
  branchBreakdown: [
    {
      branchId: 'b-main',
      branchName: 'Main Dining Wing',
      billCount: 10,
      grossSales: 13000,
      discountTotal: 300,
      netSales: 12700,
      totalBillValue: 13900,
      confirmedCollection: 13000,
      refundTotal: 0,
      netConfirmedCollection: 13000,
      outstandingBalance: 900,
    },
    {
      branchId: 'b-rooftop',
      branchName: 'Skyline Terrace',
      billCount: 4,
      grossSales: 5500,
      discountTotal: 200,
      netSales: 5300,
      totalBillValue: 5900,
      confirmedCollection: 5600,
      refundTotal: 0,
      netConfirmedCollection: 5600,
      outstandingBalance: 300,
    },
  ],
  dailyTrend: [
    { bucketLabel: '12 Dec', billCount: 14, grossSales: 18500, netSales: 18000, totalBillValue: 19800 },
  ],
  monthlyTrend: [],
};

describe('Phase 12 Hotel Owner & Admin Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('renders real financial metrics, sales trend, branch breakdown, and supports period & branch switching', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          jsonRes(200, { success: true, data: { accessToken: 'jwt-owner', expiresIn: 900, user: OWNER_USER } })
        );
      }
      if (url.includes('/reports/financial')) {
        return Promise.resolve(jsonRes(200, { success: true, data: SAMPLE_REPORT }));
      }
      if (url.endsWith('/waiter/orders')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      }
      return Promise.resolve(jsonRes(404, { success: false }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Restaurant Performance')).toBeInTheDocument();
    expect((await screen.findAllByText('Main Dining Wing')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Skyline Terrace').length).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: /Sales trend chart/i })).toBeInTheDocument();

    // Switch period to WEEKLY
    fireEvent.click(screen.getByRole('button', { name: '7 Days' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('period=WEEKLY'))).toBe(true);
    });

    // Switch authorized branch
    const branchSelect = screen.getByLabelText(/Filter by authorized branch/i);
    fireEvent.change(branchSelect, { target: { value: 'b-rooftop' } });
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('branchId=b-rooftop'))).toBe(true);
    });

    // Collapse sidebar & toggle notifications
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));
    expect(screen.getByRole('button', { name: /Expand sidebar/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Open notifications/i }));
    expect(screen.getByRole('region', { name: /Notification center/i })).toBeInTheDocument();
  });

  it('displays recoverable error state when reporting API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(
            jsonRes(200, { success: true, data: { accessToken: 'jwt-owner', expiresIn: 900, user: OWNER_USER } })
          );
        }
        if (url.includes('/reports/financial')) {
          return Promise.resolve(jsonRes(500, { success: false, message: 'Ledger service temporarily unavailable' }));
        }
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      })
    );

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Ledger service temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });
});
