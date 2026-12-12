import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { useToast } from '@/app/providers/ToastProvider';
import { Modal, Drawer } from '@/components/shared/Overlay';
import { DataTable } from '@/components/shared/DataSurface';
import { validateFields } from '@/components/shared/FormControls';
import {
  PERMISSIONS,
  ROLES,
  hasAnyPermission,
  hasPermission,
  resolveDefaultRouteForRole,
} from '@/lib/permissions/rbac';
import { sessionStore } from '@/lib/auth/session';
import type { UserProfile } from '@/types/api';

const mockWaiter: UserProfile = {
  id: 'u-1',
  email: 'waiter@hotel.test',
  fullName: 'Test Waiter',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.WAITER,
  permissions: [PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW],
};

function ToastTrigger() {
  const { notify } = useToast();
  return (
    <button
      type="button"
      onClick={() => notify({ title: 'Order synced', description: 'Table 03 updated', tone: 'success' })}
    >
      Trigger Toast
    </button>
  );
}

describe('Phase 08 SaaS Application Foundation', () => {
  beforeEach(() => {
    sessionStore.clearStaff();
    sessionStore.clearGuest();
  });

  it('evaluates RBAC permissions and default routes accurately', () => {
    expect(hasPermission(mockWaiter, PERMISSIONS.WAITER_VIEW)).toBe(true);
    expect(hasPermission(mockWaiter, PERMISSIONS.REFUND_APPROVE)).toBe(false);
    expect(hasAnyPermission(mockWaiter, [PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.ORDER_VIEW])).toBe(true);

    expect(resolveDefaultRouteForRole(ROLES.WAITER)).toBe('/waiter/dashboard');
    expect(resolveDefaultRouteForRole(ROLES.KITCHEN_STAFF)).toBe('/kitchen/kds');
    expect(resolveDefaultRouteForRole(ROLES.CASHIER)).toBe('/admin/billing');
    expect(resolveDefaultRouteForRole(ROLES.HOTEL_ADMIN)).toBe('/admin/dashboard');
    expect(resolveDefaultRouteForRole(ROLES.SUPER_ADMIN)).toBe('/platform/dashboard');
  });

  it('redirects unauthenticated requests for protected routes to /auth/login', async () => {
    render(
      <AppProviders skipInitialRefresh>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByRole('heading', { name: /^Sign in$/i })).toBeInTheDocument();
  });

  it('renders CustomerLayout cleanly for public QR entry route', async () => {
    render(
      <AppProviders skipInitialRefresh>
        <MemoryRouter initialEntries={['/customer/entry?token=signed-demo-token']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Table-Side QR Ordering/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Your Name/i)).toBeInTheDocument();
  });

  it('validates form fields and renders reusable DataTable, Modal, Drawer, and Toast', () => {
    const errors = validateFields(
      { email: '', name: 'A' },
      {
        email: (v) => (!v ? 'Email is required' : null),
        name: (v) => (v.length < 2 ? 'Name too short' : null),
      }
    );
    expect(errors.email).toBe('Email is required');
    expect(errors.name).toBe('Name too short');

    render(
      <AppProviders skipInitialRefresh>
        <ToastTrigger />
        <DataTable
          columns={[{ key: 'name', header: 'Item', render: (r: { id: string; name: string }) => r.name }]}
          rows={[{ id: '1', name: 'Smoked Paneer' }]}
          rowKey={(r) => r.id}
        />
        <Modal open onClose={() => {}} title="Confirm Action">
          <p>Modal body</p>
        </Modal>
        <Drawer open onClose={() => {}} title="Order Drawer">
          <p>Drawer body</p>
        </Drawer>
      </AppProviders>
    );

    expect(screen.getByText('Smoked Paneer')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Confirm Action' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Order Drawer' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByText('Order synced')).toBeInTheDocument();
  });
});
