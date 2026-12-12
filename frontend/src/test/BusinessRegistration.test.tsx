import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { AppRoutes } from '@/app/router/AppRouter';

function jsonRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  };
}

describe('Sprint 7 Business Onboarding & Registration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('completes 2-step registration with non-INR currency & timezone and shows provisioned workspace', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.endsWith('/public/onboarding/options')) {
        return Promise.resolve(
          jsonRes(200, {
            success: true,
            data: {
              businessTypes: ['RESTAURANT', 'HOTEL', 'CAFE'],
              currencies: ['INR', 'USD', 'GBP'],
              countries: ['India', 'United States', 'United Kingdom'],
              timezones: ['Asia/Kolkata', 'America/New_York', 'Europe/London'],
            },
          })
        );
      }
      if (url.endsWith('/public/onboarding/register') && init?.method === 'POST') {
        return Promise.resolve(
          jsonRes(201, {
            success: true,
            data: {
              tenantId: 't-new-1',
              slug: 'harbor-bistro',
              businessName: 'Harbor Bistro',
              businessType: 'HOTEL',
              status: 'PENDING_SETUP',
              onboardingStep: 'PROFILE_INITIALIZED',
              mainBranchId: 'b-main-1',
              currencyCode: 'USD',
              timezone: 'America/New_York',
              country: 'United States',
              emailVerified: false,
              phoneVerified: false,
              ownerRole: 'HOTEL_OWNER',
              createdAt: new Date().toISOString(),
            },
          })
        );
      }
      return Promise.resolve(jsonRes(401, { success: false }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <AppProviders skipInitialRefresh>
        <MemoryRouter initialEntries={['/get-started']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Register your restaurant or hotel/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Business Name/i), { target: { value: 'Harbor Bistro' } });
    fireEvent.change(screen.getByLabelText(/Business Type/i), { target: { value: 'HOTEL' } });
    fireEvent.change(screen.getByLabelText(/Country/i), { target: { value: 'United States' } });
    fireEvent.change(screen.getByLabelText(/Default Currency/i), { target: { value: 'USD' } });
    fireEvent.change(screen.getByLabelText(/Timezone/i), { target: { value: 'America/New_York' } });
    fireEvent.change(screen.getByLabelText(/Street Address/i), { target: { value: '350 Madison Ave' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'New York' } });

    fireEvent.click(screen.getByRole('button', { name: /Continue to Owner Account/i }));

    fireEvent.change(screen.getByLabelText(/Owner Full Name/i), { target: { value: 'Clara Vance' } });
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'owner@harbor.test' } });
    fireEvent.change(screen.getByLabelText(/Contact Phone/i), { target: { value: '+1-212-555-0199' } });
    fireEvent.change(screen.getByLabelText(/Owner Password/i), { target: { value: 'StrongPass@2026' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Business Workspace/i }));

    expect(await screen.findByText(/Welcome to DineFlow, Harbor Bistro/i)).toBeInTheDocument();
    expect(screen.getByText('harbor-bistro')).toBeInTheDocument();
    expect(screen.getByText('PENDING_SETUP')).toBeInTheDocument();
    expect(screen.getByText(/United States · USD/i)).toBeInTheDocument();
    expect(screen.getByText('HOTEL_OWNER')).toBeInTheDocument();
  });

  it('displays recoverable error alert on duplicate registration conflict', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.endsWith('/public/onboarding/register') && init?.method === 'POST') {
          return Promise.resolve(
            jsonRes(409, {
              success: false,
              errorCode: 'REGISTRATION_CONFLICT',
              message: 'Unable to complete registration with the provided contact details.',
            })
          );
        }
        return Promise.resolve(jsonRes(200, { success: true, data: {} }));
      })
    );

    render(
      <AppProviders skipInitialRefresh>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByLabelText(/Business Name/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Business Name/i), { target: { value: 'Duplicate Cafe' } });
    fireEvent.change(screen.getByLabelText(/Street Address/i), { target: { value: '12 Main St' } });
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Bengaluru' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Owner Account/i }));

    fireEvent.change(screen.getByLabelText(/Owner Full Name/i), { target: { value: 'Aarav' } });
    fireEvent.change(screen.getByLabelText(/Work Email/i), { target: { value: 'dup@cafe.test' } });
    fireEvent.change(screen.getByLabelText(/Contact Phone/i), { target: { value: '+91 9876543210' } });
    fireEvent.change(screen.getByLabelText(/Owner Password/i), { target: { value: 'StrongPass@2026' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Business Workspace/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Unable to complete registration/i);
    });
  });
});
