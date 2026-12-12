import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';
import { sessionStore } from '@/lib/auth/session';

function jsonRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  };
}

const SAMPLE_MENU = {
  tenantId: 'tenant-a',
  restaurantName: 'The Grand Saffron Palace',
  tableNumber: 'T-12',
  currencyCode: 'INR',
  taxPercentage: 5,
  serviceChargePercentage: 5,
  categories: [
    {
      id: 'cat-starters',
      name: 'Starters',
      displayOrder: 1,
      items: [
        {
          id: 'item-paneer',
          name: 'Smoked Paneer Tikka',
          shortDescription: 'Char-grilled cottage cheese with saffron marinade',
          detailedDescription: 'Served with mint chutney and pickled shallots.',
          effectivePrice: 360,
          originalBasePrice: 340,
          isBranchPriceOverridden: true,
          dietaryClassification: 'VEG',
          preparationTimeMinutes: 15,
          isAvailable: true,
          primaryImageUrl: null,
          variants: [
            { id: 'var-half', name: 'Half (4 pcs)', price: 240, isAvailable: true },
            { id: 'var-full', name: 'Full (8 pcs)', price: 360, isAvailable: true },
          ],
          optionGroups: [
            {
              id: 'grp-spice',
              name: 'Spice Level',
              minSelections: 1,
              maxSelections: 1,
              isRequired: true,
              options: [
                { id: 'opt-mild', name: 'Mild', additionalPrice: 0, isAvailable: true },
                { id: 'opt-hot', name: 'Extra Spicy', additionalPrice: 20, isAvailable: true },
              ],
            },
          ],
        },
        {
          id: 'item-soldout',
          name: 'Truffle Lamb Galouti',
          shortDescription: 'Slow-cooked spiced kebabs',
          effectivePrice: 520,
          isBranchPriceOverridden: false,
          dietaryClassification: 'NON_VEG',
          isAvailable: false,
          variants: [],
          optionGroups: [],
        },
      ],
    },
  ],
};

function renderCustomer(path: string) {
  return render(
    <AppProviders skipInitialRefresh>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Phase 10 Customer QR Entry & Digital Menu', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
    sessionStore.clearGuest();
  });

  it('completes QR entry -> digital menu browsing -> variant/option customization -> add to cart', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith('/customer-sessions')) {
        return Promise.resolve(
          jsonRes(200, {
            success: true,
            data: {
              guestToken: 'guest-jwt-1',
              sessionId: 'sess-1',
              tenantId: 'tenant-a',
              branchId: 'branch-1',
              tableNumber: 'T-12',
              customerName: 'Ananya',
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
            },
          })
        );
      }
      if (url.endsWith('/customer/menu')) {
        return Promise.resolve(jsonRes(200, { success: true, data: SAMPLE_MENU }));
      }
      if (url.endsWith('/customer/cart')) {
        return Promise.resolve(
          jsonRes(200, {
            success: true,
            data: {
              cartId: 'c-1',
              tenantId: 'tenant-a',
              customerSessionId: 'sess-1',
              tableNumber: 'T-12',
              currencyCode: 'INR',
              totalItemCount: 0,
              subtotal: 0,
              taxPercentage: 5,
              taxAmount: 0,
              serviceChargePercentage: 5,
              serviceChargeAmount: 0,
              grandTotal: 0,
              items: [],
            },
          })
        );
      }
      if (url.endsWith('/customer/cart/items')) {
        return Promise.resolve(
          jsonRes(200, {
            success: true,
            data: {
              cartId: 'c-1',
              tenantId: 'tenant-a',
              customerSessionId: 'sess-1',
              tableNumber: 'T-12',
              currencyCode: 'INR',
              totalItemCount: 1,
              subtotal: 380,
              taxPercentage: 5,
              taxAmount: 19,
              serviceChargePercentage: 5,
              serviceChargeAmount: 19,
              grandTotal: 418,
              items: [],
            },
          })
        );
      }
      return Promise.resolve(jsonRes(404, { success: false }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderCustomer('/customer/entry?token=signed-qr-xyz');

    fireEvent.change(await screen.findByLabelText(/Your Name/i), { target: { value: 'Ananya' } });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /View Digital Menu/i }));

    // Arrives on Digital Menu
    expect(await screen.findByText('The Grand Saffron Palace')).toBeInTheDocument();
    expect(screen.getByText('Table T-12')).toBeInTheDocument();
    expect(screen.getByText('Smoked Paneer Tikka')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();

    // Open customization drawer
    fireEvent.click(screen.getByRole('button', { name: /Customize Smoked Paneer Tikka/i }));
    expect(await screen.findByRole('dialog', { name: 'Smoked Paneer Tikka' })).toBeInTheDocument();

    // Pick Full variant & required Spice Level option
    fireEvent.click(screen.getByRole('button', { name: /Full \(8 pcs\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Extra Spicy/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add ·/i }));

    await waitFor(() => {
      expect(screen.getByText(/1 item/i)).toBeInTheDocument();
    });

    // Verify exact backend AddCartItemRequest contract
    const addCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/customer/cart/items'));
    expect(addCall).toBeTruthy();
    const sentBody = JSON.parse(addCall![1].body);
    expect(sentBody).toEqual({
      menuItemId: 'item-paneer',
      variantId: 'var-full',
      optionIds: ['opt-hot'],
      quantity: 1,
      specialInstructions: '',
    });
  });

  it('shows empty-session prompt when visiting /customer/menu without active guest session', async () => {
    renderCustomer('/customer/menu');
    expect(await screen.findByText(/Start your table session/i)).toBeInTheDocument();
  });

  it('handles expired 401 session cleanly on menu fetch', async () => {
    sessionStore.setGuestToken('expired-guest-jwt');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonRes(401, { success: false, message: 'Session expired' }))
    );

    renderCustomer('/customer/menu');
    expect(await screen.findByText(/Dining session expired/i)).toBeInTheDocument();
  });
});
