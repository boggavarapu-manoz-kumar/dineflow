import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ArrowRight, Building2, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/layout/SiteHeader';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/shared/FormControls';
import { StatusBadge } from '@/components/shared/FeedbackStates';
import {
  DEFAULT_ONBOARDING_OPTIONS,
  onboardingApi,
  type RegisterTenantPayload,
  type RegisterTenantResponse,
} from './onboardingApi';
import { cn } from '@/design-system/cn';

const BUSINESS_TYPE_LABELS: Record<string, string> = {
  RESTAURANT: 'Independent Restaurant',
  HOTEL: 'Hotel & Dining',
  CAFE: 'Café / Bakery',
  CLOUD_KITCHEN: 'Cloud Kitchen',
  RESORT: 'Resort & Hospitality',
  BAR_LOUNGE: 'Bar & Lounge',
};

export const BusinessRegistrationPage: React.FC = () => {
  const [step, setStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [registered, setRegistered] = useState<RegisterTenantResponse | null>(null);

  const [form, setForm] = useState<RegisterTenantPayload>({
    businessName: '',
    businessType: 'RESTAURANT',
    ownerName: '',
    contactEmail: '',
    contactPhone: '',
    password: '',
    country: 'India',
    timezone: 'Asia/Kolkata',
    currencyCode: 'INR',
    addressLine1: '',
    addressLine2: '',
    city: '',
  });

  const { data: rawOptions } = useQuery({
    queryKey: ['onboarding-options'],
    queryFn: onboardingApi.getOptions,
    retry: false,
    staleTime: 60_000,
  });

  const options = {
    businessTypes:
      Array.isArray(rawOptions?.businessTypes) && rawOptions.businessTypes.length > 0
        ? rawOptions.businessTypes
        : DEFAULT_ONBOARDING_OPTIONS.businessTypes,
    countries:
      Array.isArray(rawOptions?.countries) && rawOptions.countries.length > 0
        ? rawOptions.countries
        : DEFAULT_ONBOARDING_OPTIONS.countries,
    currencies:
      Array.isArray(rawOptions?.currencies) && rawOptions.currencies.length > 0
        ? rawOptions.currencies
        : DEFAULT_ONBOARDING_OPTIONS.currencies,
    timezones:
      Array.isArray(rawOptions?.timezones) && rawOptions.timezones.length > 0
        ? rawOptions.timezones
        : DEFAULT_ONBOARDING_OPTIONS.timezones,
  };

  const registerMutation = useMutation({
    mutationFn: (payload: RegisterTenantPayload) => onboardingApi.registerBusiness(payload),
    onSuccess: (res) => {
      setValidationError(null);
      setRegistered(res);
    },
    onError: (err) => {
      setValidationError(err instanceof Error ? err.message : 'Unable to complete business registration.');
    },
  });

  const updateField = <K extends keyof RegisterTenantPayload>(key: K, value: RegisterTenantPayload[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (validationError) setValidationError(null);
  };

  const handleNextStep = () => {
    if (form.businessName.trim().length < 2) {
      setValidationError('Please enter your business or restaurant name (at least 2 characters).');
      return;
    }
    if (form.addressLine1.trim().length < 3 || form.city.trim().length < 2) {
      setValidationError('Please enter your primary street address and city.');
      return;
    }
    setValidationError(null);
    setStep(2);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.ownerName.trim().length < 2) {
      setValidationError('Please enter the business owner full name.');
      return;
    }
    if (!form.contactEmail.includes('@')) {
      setValidationError('Please enter a valid work email address.');
      return;
    }
    if (form.contactPhone.trim().length < 7) {
      setValidationError('Please enter a valid contact phone number.');
      return;
    }
    if (form.password.length < 8) {
      setValidationError('Owner password must be at least 8 characters.');
      return;
    }
    setValidationError(null);
    registerMutation.mutate({
      ...form,
      businessName: form.businessName.trim(),
      ownerName: form.ownerName.trim(),
      contactEmail: form.contactEmail.trim(),
      contactPhone: form.contactPhone.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2?.trim() || undefined,
      city: form.city.trim(),
    });
  };

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] flex flex-col">
      <header className="h-16 px-6 lg:px-10 border-b border-[var(--df-border-subtle)] bg-[var(--df-bg-ivory)] flex items-center justify-between">
        <BrandMark />
        <Link
          to="/auth/login"
          className="text-xs font-medium text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)]"
        >
          Already have an account? <span className="text-[var(--df-accent)] font-semibold">Sign in</span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-2xl">
          {registered ? (
            <section
              aria-label="Registration complete"
              className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-8 sm:p-10 shadow-[var(--df-shadow-md)] space-y-6"
            >
              <div className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <span className="df-type-label text-[var(--df-accent)]">Workspace Provisioned</span>
                  <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1">
                    Welcome to DineFlow, {registered.businessName}
                  </h1>
                  <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1.5">
                    Your dedicated hospitality tenant, main branch, and owner account have been created.
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-[var(--df-radius-md)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] text-sm">
                <div>
                  <dt className="text-xs text-[var(--df-ink-muted)]">Tenant Identifier (Slug)</dt>
                  <dd className="font-mono font-semibold text-[var(--df-ink-primary)] mt-0.5">{registered.slug}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--df-ink-muted)]">Lifecycle Status</dt>
                  <dd className="mt-1">
                    <StatusBadge tone="warning" dot>{registered.status}</StatusBadge>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--df-ink-muted)]">Locale & Currency</dt>
                  <dd className="font-medium text-[var(--df-ink-primary)] mt-0.5">
                    {registered.country} · {registered.currencyCode} ({registered.timezone})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--df-ink-muted)]">Assigned Role</dt>
                  <dd className="font-mono text-xs font-semibold text-[var(--df-ink-primary)] mt-1">
                    {registered.ownerRole}
                  </dd>
                </div>
              </dl>

              {!registered.emailVerified && (
                <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-cream)]/70 border border-[var(--df-border-subtle)] p-4 text-xs text-[var(--df-ink-secondary)] flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--df-accent)] shrink-0 mt-0.5" />
                  <span>
                    Contact verification is pending. Sign in with your owner credentials to configure your menu, tables, and staff while verification completes.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Link to="/">
                  <Button variant="outline" size="md">Return to Homepage</Button>
                </Link>
                <Link to="/auth/login">
                  <Button variant="accent" size="md">
                    Sign In to Owner Portal <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </section>
          ) : (
            <div className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-7 sm:p-10 shadow-[var(--df-shadow-md)]">
              <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                  <span className="df-type-label text-[var(--df-accent)] inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> Hospitality Onboarding
                  </span>
                  <h1 className="df-type-section text-[var(--df-ink-primary)] mt-1.5">
                    Register your restaurant or hotel
                  </h1>
                  <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1">
                    Create an isolated multi-branch workspace configured for your local currency and timezone.
                  </p>
                </div>
              </div>

              {/* 2-Step Progress Indicator */}
              <ol aria-label="Registration steps" className="grid grid-cols-2 gap-3 mb-7">
                {[
                  { num: 1 as const, label: 'Business & Locale' },
                  { num: 2 as const, label: 'Owner Account' },
                ].map((item) => (
                  <li
                    key={item.num}
                    className={cn(
                      'rounded-[var(--df-radius-md)] px-4 py-2.5 border text-xs font-semibold flex items-center gap-2.5',
                      step === item.num
                        ? 'bg-[var(--df-bg-near-black)] text-white border-[var(--df-bg-near-black)]'
                        : step > item.num
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-muted)] border-[var(--df-border-subtle)]'
                    )}
                  >
                    <span className="font-mono">{item.num}.</span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ol>

              {validationError && (
                <div
                  role="alert"
                  className="mb-6 rounded-[var(--df-radius-md)] bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 flex items-start gap-2.5"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {step === 1 ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <TextField
                        label="Business Name"
                        placeholder="The Saffron Courtyard"
                        value={form.businessName}
                        onChange={(e) => updateField('businessName', e.target.value)}
                        required
                      />
                      <SelectField
                        label="Business Type"
                        value={form.businessType}
                        onChange={(e) => updateField('businessType', e.target.value)}
                        options={options.businessTypes.map((bt) => ({
                          value: bt,
                          label: BUSINESS_TYPE_LABELS[bt] || bt,
                        }))}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <SelectField
                        label="Country"
                        value={form.country}
                        onChange={(e) => updateField('country', e.target.value)}
                        options={options.countries.map((c) => ({ value: c, label: c }))}
                      />
                      <SelectField
                        label="Default Currency"
                        value={form.currencyCode}
                        onChange={(e) => updateField('currencyCode', e.target.value)}
                        options={options.currencies.map((c) => ({ value: c, label: c }))}
                      />
                      <SelectField
                        label="Timezone"
                        value={form.timezone}
                        onChange={(e) => updateField('timezone', e.target.value)}
                        options={options.timezones.map((tz) => ({ value: tz, label: tz }))}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <TextField
                        label="Street Address"
                        placeholder="42 Heritage Avenue"
                        value={form.addressLine1}
                        onChange={(e) => updateField('addressLine1', e.target.value)}
                        required
                      />
                      <TextField
                        label="City"
                        placeholder="Bengaluru"
                        value={form.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        required
                      />
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button type="button" variant="accent" size="lg" onClick={handleNextStep}>
                        Continue to Owner Account <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <TextField
                      label="Owner Full Name"
                      placeholder="Priya Nair"
                      value={form.ownerName}
                      onChange={(e) => updateField('ownerName', e.target.value)}
                      required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <TextField
                        label="Work Email"
                        type="email"
                        placeholder="owner@saffroncourtyard.com"
                        value={form.contactEmail}
                        onChange={(e) => updateField('contactEmail', e.target.value)}
                        required
                      />
                      <TextField
                        label="Contact Phone"
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={form.contactPhone}
                        onChange={(e) => updateField('contactPhone', e.target.value)}
                        required
                      />
                    </div>

                    <div className="relative">
                      <TextField
                        label="Owner Password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Minimum 8 characters"
                        value={form.password}
                        onChange={(e) => updateField('password', e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-[34px] text-[var(--df-ink-muted)] hover:text-[var(--df-ink-primary)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-3">
                      <Button type="button" variant="outline" size="md" onClick={() => setStep(1)}>
                        <ArrowLeft className="h-4 w-4" /> Back
                      </Button>
                      <Button type="submit" variant="accent" size="lg" disabled={registerMutation.isPending}>
                        {registerMutation.isPending ? 'Provisioning Workspace…' : 'Create Business Workspace'}
                      </Button>
                    </div>
                  </>
                )}
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
