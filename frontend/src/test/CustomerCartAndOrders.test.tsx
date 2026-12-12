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

const SAMPLE_CART = {
  cartId: 'cart-1',
  tenantId: 'tenant-1',
  branchId: 'branch-1',
  customerSessionId: 'sess-1',
  tableNumber: 'T-05',
  currencyCode: 'INR',
  totalItemCount: 2,
  subtotal: 400,
  taxPercentage: 5,
  taxAmount: 20,
  serviceChargePercentage: 5,
  serviceChargeAmount: 20,
  grandTotal: 440,
  items: [
    {
      cartItemId: 'ci-1',
      menuItemId: 'm-1',
      itemName: 'Smoked Paneer Tikka',
      variantId: 'v-1',
      variantName: 'Full (8 pcs)',
      unitPrice: 200,
      quantity: 2,
      lineTotal: 400,
      specialInstructions: 'Less spicy',
      isAvailable: true,
      selectedOptions: [{ optionId: 'o-1', optionName: 'Mint Dip', additionalPrice: 20 }],
    },
  ],
};

const SAMPLE_ORDER = {
  orderId: 'ord-99',
  orderNumber: 'ORD-2026-0099',
  status: 'SERVED',
  tenantId: 'tenant-1',
  branchId: 'branch-1',
  tableNumber: 'T-05',
  currencyCode: 'INR',
  totalItemCount: 2,
  subtotal: 400,
  taxPercentage: 5,
  taxAmount: 20,
  serviceChargePercentage: 5,
  serviceChargeAmount: 20,
  grandTotal: 440,
  specialNotes: 'Serve starters first',
  createdAt: new Date().toISOString(),
  items: [
    {
      itemId: 'oi-1',
      menuItemId: 'm-1',
      itemName: 'Smoked Paneer Tikka',
      variantName: 'Full (8 pcs)',
      quantity: 2,
      baseUnitPrice: 180,
      optionsUnitPrice: 20,
      effectiveUnitPrice: 200,
      lineTotal: 400,
      options: [{ optionId: 'o-1', optionName: 'Mint Dip', priceContribution: 20 }],
    },
  ],
};

function renderAt(path: string) {
  return render(
    <AppProviders skipInitialRefresh>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Phase 11 Customer Cart, Order Submission & Tracking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStore.clearStaff();
    sessionStore.setGuestToken('valid-guest-jwt');
  });

  it('displays server pricing, handles 409 PRICE_MISMATCH refresh, and submits with Idempotency-Key', async () => {
    let orderAttempts = 0;
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/customer/cart') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(jsonRes(200, { success: true, data: SAMPLE_CART }));
      }
      if (url.endsWith('/customer/menu')) {
        return Promise.resolve(jsonRes(200, { success: true, data: { categories: [] } }));
      }
      if (url.endsWith('/customer/orders') && init?.method === 'POST') {
        orderAttempts++;
        if (orderAttempts === 1) {
          return Promise.resolve(
            jsonRes(409, {
              success: false,
              errorCode: 'PRICE_MISMATCH',
              message: 'Menu prices updated on the server. Review refreshed total.',
            })
          );
        }
        return Promise.resolve(jsonRes(201, { success: true, data: SAMPLE_ORDER }));
      }
      if (url.endsWith('/customer/orders/ord-99')) {
        return Promise.resolve(jsonRes(200, { success: true, data: SAMPLE_ORDER }));
      }
      if (url.endsWith('/customer/bills/current')) {
        return Promise.resolve(jsonRes(404, { success: false, message: 'No bill yet' }));
      }
      return Promise.resolve(jsonRes(404, { success: false }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/customer/cart');

    expect(await screen.findByText('Smoked Paneer Tikka')).toBeInTheDocument();
    expect(screen.getByText(/Variant: Full \(8 pcs\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Mint Dip/i)).toBeInTheDocument();

    // First attempt triggers server 409 price mismatch warning
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Place Order/i }));
    expect(await screen.findByText(/Menu prices updated on the server/i)).toBeInTheDocument();

    // Second attempt succeeds with Idempotency-Key and lands on Tracking page
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Place Order/i }));
    expect(await screen.findByText(/Order confirmed — ORD-2026-0099/i)).toBeInTheDocument();

    // Verify SERVED order does NOT falsely display PAID
    expect(screen.getByText('SERVED')).toBeInTheDocument();
    expect(screen.getByText('UNBILLED')).toBeInTheDocument();

    // Verify Idempotency-Key header was attached
    const postOrderCall = fetchMock.mock.calls.find(
      ([u, opts]) => String(u).endsWith('/customer/orders') && opts?.method === 'POST'
    );
    const headers = postOrderCall![1].headers as Record<string, string>;
    expect(headers['Idempotency-Key']).toMatch(/^ord-/);
  });

  it('updates item quantity via PATCH and lists customer order history', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/customer/cart') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(jsonRes(200, { success: true, data: SAMPLE_CART }));
      }
      if (url.endsWith('/customer/cart/items/ci-1') && init?.method === 'PATCH') {
        return Promise.resolve(
          jsonRes(200, {
            success: true,
            data: { ...SAMPLE_CART, grandTotal: 660, items: [{ ...SAMPLE_CART.items[0], quantity: 3, lineTotal: 600 }] },
          })
        );
      }
      if (url.endsWith('/customer/orders')) {
        return Promise.resolve(jsonRes(200, { success: true, data: [SAMPLE_ORDER] }));
      }
      return Promise.resolve(jsonRes(200, { success: true, data: { categories: [] } }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/customer/cart');
    expect(await screen.findByText('Smoked Paneer Tikka')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Increase quantity of Smoked Paneer Tikka/i }));
    await waitFor(() => {
      expect(screen.getByText('3')).toBeInTheDocument();
    });

    // Render order history route
    renderAt('/customer/orders');
    expect(await screen.findByText('ORD-2026-0099')).toBeInTheDocument();
  });
});
