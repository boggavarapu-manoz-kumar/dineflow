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

const WAITER_USER: UserProfile = {
  id: 'w-1',
  email: 'waiter@hotel.test',
  fullName: 'Aarav',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.WAITER,
  permissions: [PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW],
};

const MANAGER_USER: UserProfile = {
  id: 'm-1',
  email: 'manager@hotel.test',
  fullName: 'Branch Manager',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.BRANCH_MANAGER,
  permissions: [PERMISSIONS.WAITER_ASSIGN, PERMISSIONS.ORDER_MANAGE, PERMISSIONS.ORDER_VIEW],
};

const ORDERS = [
  {
    orderId: 'ord-1',
    orderNumber: 'ORD-101',
    status: 'PLACED',
    tenantId: 't-1',
    branchId: 'b-1',
    tableNumber: 'T-02',
    currencyCode: 'INR',
    totalItemCount: 1,
    subtotal: 340,
    taxPercentage: 5,
    taxAmount: 17,
    serviceChargePercentage: 5,
    serviceChargeAmount: 17,
    grandTotal: 374,
    createdAt: new Date().toISOString(),
    items: [{ itemId: 'i-1', menuItemId: 'm-1', itemName: 'Paneer Tikka', quantity: 1, baseUnitPrice: 340, optionsUnitPrice: 0, effectiveUnitPrice: 340, lineTotal: 340, options: [] }],
  },
  {
    orderId: 'ord-2',
    orderNumber: 'ORD-102',
    status: 'READY',
    tenantId: 't-1',
    branchId: 'b-1',
    tableNumber: 'T-09',
    currencyCode: 'INR',
    totalItemCount: 2,
    subtotal: 500,
    taxPercentage: 5,
    taxAmount: 25,
    serviceChargePercentage: 5,
    serviceChargeAmount: 25,
    grandTotal: 550,
    assignedWaiterId: 'w-1',
    createdAt: new Date().toISOString(),
    items: [{ itemId: 'i-2', menuItemId: 'm-2', itemName: 'Garlic Naan', quantity: 2, baseUnitPrice: 250, optionsUnitPrice: 0, effectiveUnitPrice: 250, lineTotal: 500, options: [] }],
  },
];

describe('Phase 14 Waiter Workspace & Order Dispatch', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('displays waiter orders, filters Ready to Serve, and transitions PLACED -> ACCEPTED', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-w', expiresIn: 900, user: WAITER_USER } }));
      }
      if (url.endsWith('/waiter/orders') || url.endsWith('/waiter/dispatch-queue')) {
        return Promise.resolve(jsonRes(200, { success: true, data: ORDERS }));
      }
      if (url.endsWith('/orders/ord-1/transition') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { ...ORDERS[0], status: 'ACCEPTED' } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/waiter/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('ORD-101')).toBeInTheDocument();
    expect(screen.getByText('ORD-102')).toBeInTheDocument();

    // Accept PLACED order
    fireEvent.click(screen.getByRole('button', { name: /Accept & Send to Kitchen/i }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, opts]) => String(u).endsWith('/orders/ord-1/transition') && opts?.method === 'POST'
        )
      ).toBe(true);
    });

    // Filter to Ready to Serve
    fireEvent.click(screen.getByRole('tab', { name: /Ready to Serve \(1\)/i }));
    expect(screen.getByText('ORD-102')).toBeInTheDocument();
    expect(screen.queryByText('ORD-101')).not.toBeInTheDocument();

    // Filter to My Tables (only ORD-102 is assigned to w-1)
    fireEvent.click(screen.getByRole('tab', { name: /My Tables \(1\)/i }));
    expect(screen.getByText('ORD-102')).toBeInTheDocument();
    expect(screen.queryByText('ORD-101')).not.toBeInTheDocument();
  });

  it('surfaces backend rejection on invalid waiter transition and prevents fake state change', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-w', expiresIn: 900, user: WAITER_USER } }));
        }
        if (url.endsWith('/waiter/orders') || url.endsWith('/waiter/dispatch-queue')) {
          return Promise.resolve(jsonRes(200, { success: true, data: ORDERS }));
        }
        if (url.endsWith('/orders/ord-2/transition') && init?.method === 'POST') {
          return Promise.resolve(jsonRes(409, { success: false, message: 'Order was already served by another waiter' }));
        }
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      })
    );

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/waiter/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('ORD-102')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mark Served to Table/i }));
    expect(await screen.findByText(/Order action rejected/i)).toBeInTheDocument();
    // Button remains available (never falsely transitioned to Delivered)
    expect(screen.getByRole('button', { name: /Mark Served to Table/i })).toBeInTheDocument();
  });

  it('allows authorized manager to assign a waiter in Admin Orders Dispatch', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-m', expiresIn: 900, user: MANAGER_USER } }));
      }
      if (url.endsWith('/waiter/dispatch-queue')) {
        return Promise.resolve(jsonRes(200, { success: true, data: ORDERS }));
      }
      if (url.endsWith('/waiter/orders/ord-1/assign') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { ...ORDERS[0], assignedWaiterId: 'waiter-uuid-1' } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/orders']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('ORD-101')).toBeInTheDocument();

    const assignBtns = screen.getAllByRole('button', { name: /Assign/i });
    fireEvent.click(assignBtns[0]);

    fireEvent.change(screen.getByLabelText(/Waiter User ID/i), { target: { value: 'waiter-uuid-1' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Assignment/i }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, opts]) => String(u).endsWith('/waiter/orders/ord-1/assign') && opts?.method === 'POST'
        )
      ).toBe(true);
    });
  });
});
