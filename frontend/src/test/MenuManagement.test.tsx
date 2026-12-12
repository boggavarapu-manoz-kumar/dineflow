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

const ADMIN_USER: UserProfile = {
  id: 'u-admin',
  email: 'admin@hotel.test',
  fullName: 'Hotel Admin',
  status: 'ACTIVE',
  activeTenantId: 'tenant-1',
  branchId: 'branch-1',
  role: ROLES.HOTEL_ADMIN,
  permissions: [PERMISSIONS.MENU_VIEW, PERMISSIONS.MENU_MANAGE],
};

const READONLY_USER: UserProfile = {
  ...ADMIN_USER,
  role: ROLES.BRANCH_MANAGER,
  permissions: [PERMISSIONS.MENU_VIEW],
};

const CATEGORIES = [
  { id: 'cat-1', name: 'Starters', description: 'Small plates', displayOrder: 1, isActive: true },
];

const ITEMS_PAGE = {
  content: [
    {
      id: 'item-1',
      categoryId: 'cat-1',
      categoryName: 'Starters',
      name: 'Smoked Paneer Tikka',
      shortDescription: 'Char-grilled cottage cheese',
      basePrice: 340,
      dietaryClassification: 'VEG',
      isActive: true,
      isAvailable: true,
    },
  ],
  number: 0,
  size: 15,
  totalElements: 1,
  totalPages: 1,
};

const ITEM_DETAIL = {
  id: 'item-1',
  tenantId: 'tenant-1',
  categoryId: 'cat-1',
  categoryName: 'Starters',
  name: 'Smoked Paneer Tikka',
  shortDescription: 'Char-grilled cottage cheese',
  basePrice: 340,
  dietaryClassification: 'VEG',
  isActive: true,
  isAvailable: true,
  displayOrder: 1,
  images: [],
  variants: [{ id: 'v-1', name: 'Full', price: 340, isActive: true, isAvailable: true }],
  optionGroups: [],
};

describe('Phase 13 Menu & Branch Configuration Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
  });

  it('lists items and categories, opens editor for variants and branch pricing override', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-a', expiresIn: 900, user: ADMIN_USER } }));
      }
      if (url.endsWith('/menu/categories')) {
        return Promise.resolve(jsonRes(200, { success: true, data: CATEGORIES }));
      }
      if (url.includes('/menu/items?')) {
        return Promise.resolve(jsonRes(200, { success: true, data: ITEMS_PAGE }));
      }
      if (url.endsWith('/menu/items/item-1')) {
        return Promise.resolve(jsonRes(200, { success: true, data: ITEM_DETAIL }));
      }
      if (url.endsWith('/menu/items/item-1/branches/branch-1') && init?.method === 'PUT') {
        return Promise.resolve(jsonRes(200, { success: true, data: { priceOverride: 390, isAvailable: true } }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: {} }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/menu']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Smoked Paneer Tikka')).toBeInTheDocument();

    // Open Dish Detail Editor Drawer
    fireEvent.click(screen.getByRole('button', { name: /Configure Smoked Paneer Tikka/i }));
    expect(await screen.findByRole('tab', { name: /Variants \(1\)/i })).toBeInTheDocument();

    // Switch to Images & Branch tab and save branch price override
    fireEvent.click(screen.getByRole('tab', { name: /Images & Branch/i }));
    const priceInput = screen.getByLabelText(/Branch Override Price/i);
    fireEvent.change(priceInput, { target: { value: '390' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Branch Override/i }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([u, opts]) => String(u).endsWith('/menu/items/item-1/branches/branch-1') && opts?.method === 'PUT'
        )
      ).toBe(true);
    });

    // Switch to Categories tab
    fireEvent.click(screen.getByRole('button', { name: /Close Smoked Paneer Tikka/i }));
    fireEvent.click(screen.getByRole('button', { name: /Categories \(1\)/i }));
    expect(await screen.findByText('Menu Categories')).toBeInTheDocument();
  });

  it('hides write controls when user only holds MENU_VIEW permission', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.endsWith('/auth/refresh')) {
          return Promise.resolve(jsonRes(200, { success: true, data: { accessToken: 'jwt-ro', expiresIn: 900, user: READONLY_USER } }));
        }
        if (url.endsWith('/menu/categories')) {
          return Promise.resolve(jsonRes(200, { success: true, data: CATEGORIES }));
        }
        if (url.includes('/menu/items?')) {
          return Promise.resolve(jsonRes(200, { success: true, data: ITEMS_PAGE }));
        }
        return Promise.resolve(jsonRes(200, { success: true, data: {} }));
      })
    );

    render(
      <AppProviders skipInitialRefresh={false}>
        <MemoryRouter initialEntries={['/admin/menu']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Smoked Paneer Tikka')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New Dish/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Smoked Paneer Tikka/i })).not.toBeInTheDocument();
  });
});
