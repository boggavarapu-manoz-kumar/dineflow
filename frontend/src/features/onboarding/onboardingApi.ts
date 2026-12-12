import { apiRequest } from '@/lib/api/client';

export interface OnboardingOptions {
  businessTypes: string[];
  currencies: string[];
  countries: string[];
  timezones: string[];
}

export interface RegisterTenantPayload {
  businessName: string;
  businessType: string;
  ownerName: string;
  contactEmail: string;
  contactPhone: string;
  password: string;
  country: string;
  timezone: string;
  currencyCode: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
}

export interface RegisterTenantResponse {
  tenantId: string;
  slug: string;
  businessName: string;
  businessType: string;
  status: string;
  onboardingStep: string;
  mainBranchId: string;
  currencyCode: string;
  timezone: string;
  country: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  ownerRole: string;
  createdAt: string;
}

export const DEFAULT_ONBOARDING_OPTIONS: OnboardingOptions = {
  businessTypes: ['RESTAURANT', 'HOTEL', 'CAFE', 'CLOUD_KITCHEN', 'RESORT', 'BAR_LOUNGE'],
  currencies: ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'],
  countries: [
    'India',
    'United States',
    'United Kingdom',
    'United Arab Emirates',
    'Singapore',
    'Australia',
    'Canada',
    'Germany',
  ],
  timezones: [
    'Asia/Kolkata',
    'America/New_York',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Berlin',
    'Asia/Dubai',
    'Asia/Singapore',
    'Australia/Sydney',
  ],
};

export const onboardingApi = {
  getOptions: () =>
    apiRequest<OnboardingOptions>('/public/onboarding/options', {
      authMode: 'none',
    }),
  registerBusiness: (payload: RegisterTenantPayload) =>
    apiRequest<RegisterTenantResponse>('/public/onboarding/register', {
      method: 'POST',
      authMode: 'none',
      body: payload,
    }),
};
