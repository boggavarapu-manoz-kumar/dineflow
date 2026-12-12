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

const CHEF_USER: UserProfile = {
  id: 'chef-1',
  email: 'chef@hotel.test',
  fullName: 'Chef Meera',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.KITCHEN_STAFF,
  permissions: [PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.KITCHEN_UPDATE],
};

const TICKETS = [
  {
    orderId: 'ord-a',
    orderNumber: 'ORD-501',
    tableNumber: 'T-04',
    status: 'ACCEPTED',
    branchId: 'b-1',
    totalItemCount: 2,
    specialNotes: 'Allergy: no peanuts',
    createdAt: new Date().toISOString(),
    acceptedAt: new Date().toISOString(),
    items: [
      {
        itemId: 'ki-1',
        itemName: 'Smoked Paneer Tikka',
        variantName: 'Full',
        quantity: 2,
        specialInstructions: 'Extra charred',
        options: ['Mint Dip'],
      },
    ],
  },
  {
    orderId: 'ord-b',
    orderNumber: 'ORD-502',
    tableNumber: 'T-07',
    status: 'PREPARING',
    branchId: 'b-1',
    totalItemCount: 1,
    createdAt: new Date().toISOString(),
    items: [
      {
        itemId: 'ki-2',
        itemName: 'Garlic Naan',
        quantity: 1,
        options: [],
      },
    ],
  },
];

describe('Phase 15 Kitchen Display System (KDS)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('renders 3 columns and executes ACCEPTED -> PREPARING and PREPARING -> READY', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-k', expiresIn: 900, user: CHEF_USER } }));
      }
      if (url.endsWith('/kitchen/queue')) {
        return Promise.resolve(jsonRes(200, { success: true, data: TICKETS }));
      }
      if (url.endsWith('/kitchen/orders/ord-a/prepare') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { orderId: 'ord-a', status: 'PREPARING' } }));
      }
      if (url.endsWith('/kitchen/orders/ord-b/ready') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { orderId: 'ord-b', status: 'READY' } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/kitchen/kds']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('ORD-501')).toBeInTheDocument();
    expect(screen.getByText('ORD-502')).toBeInTheDocument();
    expect(screen.getByText(/Allergy: no peanuts/i)).toBeInTheDocument();
    expect(screen.getByText(/Extra charred/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Preparing/i }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/kitchen/orders/ord-a/prepare'))).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark Ready/i }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/kitchen/orders/ord-b/ready'))).toBe(true);
    });
  });

  it('surfaces backend rejection error and never fakes ticket transition', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-k', expiresIn: 900, user: CHEF_USER } }));
        }
        if (url.endsWith('/kitchen/queue')) {
          return Promise.resolve(jsonRes(200, { success: true, data: [TICKETS[0]] }));
        }
        if (url.endsWith('/kitchen/orders/ord-a/prepare') && init?.method === 'POST') {
          return Promise.resolve(jsonRes(409, { success: false, message: 'Order was already cancelled by guest' }));
        }
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      })
    );

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/kitchen/kds']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('ORD-501')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Preparing/i }));
    expect(await screen.findByText(/Order was already cancelled by guest/i)).toBeInTheDocument();
    // Ticket remains in Accepted state (Start Preparing still shown)
    expect(screen.getByRole('button', { name: /Start Preparing/i })).toBeInTheDocument();
  });
});
