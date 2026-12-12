import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { useNotificationCenter } from '@/features/notifications/NotificationCenterContext';
import { sessionStore } from '@/lib/auth/session';
import { PERMISSIONS, ROLES } from '@/lib/permissions/rbac';
import type { UserProfile } from '@/types/api';

function jsonRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
    blob: async () => new Blob(['csv,data'], { type: 'text/csv' }),
  };
}

const ADMIN_USER: UserProfile = {
  id: 'u-rep',
  email: 'owner@hotel.test',
  fullName: 'Owner',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.HOTEL_OWNER,
  permissions: [PERMISSIONS.REPORT_FINANCIAL_VIEW, PERMISSIONS.REPORT_FINANCIAL_EXPORT],
};

const REPORT = {
  tenantId: 't-1',
  periodType: 'MONTHLY',
  fromDate: '2026-12-01',
  toDate: '2026-12-12',
  timezone: 'Asia/Kolkata',
  currencyCode: 'INR',
  billCount: 20,
  grossSales: 40000,
  discountTotal: 1000,
  netSales: 39000,
  serviceChargeTotal: 1950,
  taxTotal: 1950,
  totalBillValue: 42900,
  averageBillValue: 2145,
  outstandingBillCount: 2,
  outstandingBalance: 2900,
  confirmedCollectionTotal: 40000,
  cashCollectionTotal: 15000,
  onlineCollectionTotal: 25000,
  refundCount: 1,
  refundTotal: 500,
  netConfirmedCollection: 39500,
  totalOrderCount: 25,
  totalOrderValue: 44000,
  cancelledOrderCount: 2,
  cancelledOrderValue: 1100,
  paymentMethodBreakdown: [
    { paymentMethod: 'UPI', transactionCount: 12, confirmedAmount: 25000 },
    { paymentMethod: 'CASH', transactionCount: 8, confirmedAmount: 15000 },
  ],
  branchBreakdown: [],
  dailyTrend: [{ bucketLabel: '12 Dec', billCount: 20, grossSales: 40000, netSales: 39000, totalBillValue: 42900 }],
  monthlyTrend: [],
};

function NotificationProbe() {
  const { notifications, unreadCount, pushNotification, markAllRead } = useNotificationCenter();
  return (
    <div>
      <span data-testid="unread">{unreadCount}</span>
      <span data-testid="total">{notifications.length}</span>
      <button
        type="button"
        onClick={() =>
          pushNotification({
            eventId: 'evt-1',
            eventType: 'ORDER_PLACED',
            payload: { orderNumber: 'ORD-77' },
          })
        }
      >
        Push Event
      </button>
      <button type="button" onClick={markAllRead}>
        Clear Unread
      </button>
    </div>
  );
}

describe('Phase 17 Reporting, Analytics & Notification Center', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('displays 5 distinct authoritative financial measures, custom date filter, and CSV export', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-r', expiresIn: 900, user: ADMIN_USER } }));
      }
      if (url.includes('/reports/financial/export/csv')) {
        return Promise.resolve(jsonRes(200, ''));
      }
      if (url.includes('/reports/financial')) {
        return Promise.resolve(jsonRes(200, { success: true, data: REPORT }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:mock'), revokeObjectURL: vi.fn() });

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Financial Reports & Analytics')).toBeInTheDocument();
    expect(await screen.findByText('Order Value')).toBeInTheDocument();
    expect(screen.getByText('Billed Amount')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Collections')).toBeInTheDocument();
    expect(screen.getByText('Refunds')).toBeInTheDocument();
    expect(screen.getByText('Outstanding Balance')).toBeInTheDocument();
    expect(screen.getByText(/UPI/i)).toBeInTheDocument();

    // Switch to Custom Range
    fireEvent.click(screen.getByRole('button', { name: 'Custom Range' }));
    expect(screen.getByLabelText(/From Date/i)).toBeInTheDocument();

    // Trigger CSV export
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/reports/financial/export/csv'))).toBe(true);
    });
  });

  it('deduplicates notifications by eventId and supports markAllRead', () => {
    render(
      <AppProviders skipInitialRefresh>
        <NotificationProbe />
      </AppProviders>
    );

    const pushBtn = screen.getByRole('button', { name: 'Push Event' });
    fireEvent.click(pushBtn);
    fireEvent.click(pushBtn); // duplicate eventId must be ignored

    expect(screen.getByTestId('total')).toHaveTextContent('1');
    expect(screen.getByTestId('unread')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Clear Unread' }));
    expect(screen.getByTestId('unread')).toHaveTextContent('0');
  });
});
