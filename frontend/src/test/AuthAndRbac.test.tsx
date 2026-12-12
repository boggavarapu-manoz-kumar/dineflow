import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { sessionStore } from '@/lib/auth/session';
import { PERMISSIONS, ROLES } from '@/lib/permissions/rbac';
import type { UserProfile } from '@/types/api';

function makeJsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  };
}

function renderAt(path: string, skipInitialRefresh = true) {
  return render(
    <AppProviders skipInitialRefresh={skipInitialRefresh}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Phase 09 Authentication, Session Management & RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
    sessionStore.clearGuest();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('logs in a valid WAITER, routes to /waiter/dashboard, and keeps tokens out of web storage', async () => {
    const waiterUser: UserProfile = {
      id: 'u-waiter',
      email: 'waiter@hotel.test',
      fullName: 'Aarav Waiter',
      status: 'ACTIVE',
      activeTenantId: 'tenant-1',
      branchId: 'branch-1',
      role: ROLES.WAITER,
      permissions: [PERMISSIONS.WAITER_VIEW, PERMISSIONS.ORDER_VIEW],
    };

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/login')) {
        return Promise.resolve(
          makeJsonResponse(200, {
            success: true,
            data: { accessToken: 'jwt-waiter-123', expiresIn: 900, user: waiterUser },
          })
        );
      }
      return Promise.resolve(makeJsonResponse(200, { success: true, data: [] }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/auth/login');

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'waiter@hotel.test' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Password@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByText(/Active Floor Queue/i)).toBeInTheDocument();
    expect(sessionStore.getStaffToken()).toBe('jwt-waiter-123');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    // Verify credentials: 'include' was sent for HttpOnly cookie
    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe('include');
  });

  it('displays an error alert on invalid credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        makeJsonResponse(401, { success: false, message: 'Invalid credentials', errorCode: 'BAD_CREDENTIALS' })
      )
    );

    renderAt('/auth/login');

    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'wrong@hotel.test' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'badpass' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByText(/Invalid credentials/i)).toBeInTheDocument();
    expect(sessionStore.getStaffToken()).toBeNull();
  });

  it('restores session via silent /auth/refresh cookie and enforces logout', async () => {
    const kitchenUser: UserProfile = {
      id: 'u-kitchen',
      email: 'chef@hotel.test',
      fullName: 'Chef Meera',
      status: 'ACTIVE',
      activeTenantId: 'tenant-1',
      branchId: 'branch-1',
      role: ROLES.KITCHEN_STAFF,
      permissions: [PERMISSIONS.KITCHEN_VIEW, PERMISSIONS.KITCHEN_UPDATE],
    };

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(
          makeJsonResponse(200, {
            success: true,
            data: { accessToken: 'jwt-refreshed', expiresIn: 900, user: kitchenUser },
          })
        );
      }
      if (url.endsWith('/auth/logout')) {
        return Promise.resolve(makeJsonResponse(200, { success: true, data: { status: 'LOGGED_OUT' } }));
      }
      if (url.endsWith('/kitchen/queue')) {
        return Promise.resolve(makeJsonResponse(200, { success: true, data: [] }));
      }
      return Promise.resolve(makeJsonResponse(404, { success: false }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/kitchen/kds', false);

    expect(await screen.findByText(/Kitchen Queue/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sign out/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Sign in$/i })).toBeInTheDocument();
    });
    expect(sessionStore.getStaffToken()).toBeNull();
  });

  it('blocks unauthorized direct URL access with 403 Access Denied', async () => {
    const waiterUser: UserProfile = {
      id: 'u-waiter',
      email: 'waiter@hotel.test',
      fullName: 'Aarav Waiter',
      status: 'ACTIVE',
      activeTenantId: 'tenant-1',
      branchId: 'branch-1',
      role: ROLES.WAITER,
      permissions: [PERMISSIONS.WAITER_VIEW],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        makeJsonResponse(200, {
          success: true,
          data: { accessToken: 'jwt-w', expiresIn: 900, user: waiterUser },
        })
      )
    );

    renderAt('/platform/dashboard', false);

    expect(await screen.findByText(/Access Denied \(403\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/Platform Health & Telemetry/i)).not.toBeInTheDocument();
  });

  it('filters AdminLayout sidebar navigation strictly by backend permissions', async () => {
    const cashierUser: UserProfile = {
      id: 'u-cashier',
      email: 'cashier@hotel.test',
      fullName: 'Priya Cashier',
      status: 'ACTIVE',
      activeTenantId: 'tenant-1',
      branchId: 'branch-1',
      role: ROLES.CASHIER,
      permissions: [PERMISSIONS.BILL_VIEW, PERMISSIONS.PAYMENT_PROCESS],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        makeJsonResponse(200, {
          success: true,
          data: { accessToken: 'jwt-c', expiresIn: 900, user: cashierUser },
        })
      )
    );

    renderAt('/admin/billing', false);

    expect(await screen.findByText(/Bills & GST Invoices/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bills & Invoices/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Payments & Refunds/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Menu Catalog/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Promotions/i })).not.toBeInTheDocument();
  });

  it('renders Session Expired screen and handles Forgot Password 501 gracefully', async () => {
    renderAt('/auth/session-expired');
    expect(screen.getByText(/Your session has expired/i)).toBeInTheDocument();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        makeJsonResponse(501, {
          success: false,
          errorCode: 'PASSWORD_RESET_NOT_CONFIGURED',
          message: 'Self-service password reset is not enabled for this deployment. Contact your hotel administrator.',
        })
      )
    );

    renderAt('/auth/forgot-password');
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'staff@hotel.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Request Recovery/i }));

    expect(await screen.findByText(/Self-service password reset is not enabled/i)).toBeInTheDocument();
  });
});
