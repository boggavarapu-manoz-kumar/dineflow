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

const SUPER_ADMIN: UserProfile = {
  id: 'u-sa',
  email: 'superadmin@dineflow.com',
  fullName: 'Platform Admin',
  status: 'ACTIVE',
  activeTenantId: null,
  branchId: null,
  role: ROLES.SUPER_ADMIN,
  permissions: [PERMISSIONS.PLATFORM_MANAGE, PERMISSIONS.REPORT_FINANCIAL_VIEW],
};

const HOTEL_ADMIN: UserProfile = {
  id: 'u-ha',
  email: 'admin@hotel.test',
  fullName: 'Hotel Admin',
  status: 'ACTIVE',
  activeTenantId: 't-1',
  branchId: 'b-1',
  role: ROLES.HOTEL_ADMIN,
  permissions: [PERMISSIONS.MENU_MANAGE, PERMISSIONS.ORDER_MANAGE],
};

describe('Phase 18 Platform Super-Admin Control Center', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('loads real platform telemetry for SUPER_ADMIN and requires confirmation for sensitive reconciliation run', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-sa', expiresIn: 900, user: SUPER_ADMIN } }));
      }
      if (url.endsWith('/health')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { status: 'UP', appName: 'DineFlow', version: '1.0', environment: 'prod' } }));
      }
      if (url.endsWith('/payments/reconciliation/locks')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [{ name: 'paymentReconciliationJob', lockedBy: 'node-1', lockUntil: new Date().toISOString(), active: true }] }));
      }
      if (url.endsWith('/payments/reconciliation/history')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [] }));
      }
      if (url.endsWith('/payments/metrics/webhooks')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { processedCount: 42, failedCount: 0, duplicateCount: 3 } }));
      }
      if (url.endsWith('/payments/reconciliation/run') && init?.method === 'POST') {
        return Promise.resolve(jsonRes(200, { success: true, data: { processed: 0 } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: {} }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/platform/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Platform Operations & Telemetry')).toBeInTheDocument();
    expect(await screen.findByText('UP')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();

    // Sensitive action requires confirmation modal first
    fireEvent.click(screen.getByRole('button', { name: /Run Payment Reconciliation/i }));
    expect(await screen.findByRole('dialog', { name: /Confirm Manual Payment Reconciliation/i })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/payments/reconciliation/run'))).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Execute/i }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/payments/reconciliation/run'))).toBe(true);
    });
  });

  it('strictly blocks ordinary HOTEL_ADMIN from accessing /platform/dashboard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonRes(200, { success: true, data: { accessToken: 'jwt-ha', expiresIn: 900, user: HOTEL_ADMIN } })
      )
    );

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/platform/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Access Denied \(403\)/i)).toBeInTheDocument();
    expect(screen.queryByText('Platform Operations & Telemetry')).not.toBeInTheDocument();
  });
});
