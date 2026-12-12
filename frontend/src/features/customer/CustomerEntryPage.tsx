import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Loader2, QrCode, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { EmptyState, ErrorState, StatusBadge } from '@/components/shared/FeedbackStates';
import { TextField, validateFields } from '@/components/shared/FormControls';
import { customerApi } from './customerApi';
import { useCustomerSession } from './CustomerSessionContext';
import { ApiError } from '@/lib/api/client';

const MOBILE_REGEX = /^\+?[0-9]{7,15}$/;

export const CustomerEntryPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setSession } = useCustomerSession();

  const urlToken = searchParams.get('token') || searchParams.get('entryToken') || '';
  const sessionExpiredReason = searchParams.get('reason') === 'expired';

  const [signedEntryToken, setSignedEntryToken] = useState(urlToken);
  const [devContext, setDevContext] = useState<{ restaurantName: string; tableNumber: string } | null>(null);
  const [loadingDevToken, setLoadingDevToken] = useState(false);

  const [name, setName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; mobileNumber?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Local dev convenience ONLY: fetch fresh signed QR token from /health/local-demo when no ?token= is supplied
  useEffect(() => {
    if (urlToken) {
      setSignedEntryToken(urlToken);
      return;
    }
    if (!import.meta.env.DEV) return;
    let active = true;
    setLoadingDevToken(true);
    customerApi
      .getLocalDemoQr()
      .then((demo) => {
        if (!active) return;
        setSignedEntryToken(demo.entryToken);
        setDevContext({ restaurantName: demo.restaurantName, tableNumber: demo.tableNumber });
      })
      .catch(() => {
        // Ignore if local-demo endpoint is not enabled
      })
      .finally(() => {
        if (active) setLoadingDevToken(false);
      });
    return () => {
      active = false;
    };
  }, [urlToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const cleanedMobile = mobileNumber.replace(/[\s-]/g, '');
    const errs = validateFields(
      { name: name.trim(), mobileNumber: cleanedMobile },
      {
        name: (v) => (!v ? 'Please enter your name.' : v.length < 2 ? 'Enter at least 2 characters.' : null),
        mobileNumber: (v) =>
          !v
            ? 'Please enter your mobile number.'
            : !MOBILE_REGEX.test(v)
              ? 'Enter a valid 7–15 digit mobile number.'
              : null,
      }
    );
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const session = await customerApi.startSession({
        name: name.trim(),
        mobileNumber: cleanedMobile,
        signedEntryToken,
      });
      setSession(session);
      navigate('/customer/menu', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 410)) {
        setServerError(err.message || 'This table QR code is invalid or expired. Please scan the QR code at your table again.');
      } else {
        setServerError(err instanceof Error ? err.message : 'Unable to start your dining session. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingDevToken) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--df-accent)] mx-auto" />
        <p className="df-type-supporting text-[var(--df-ink-muted)] mt-3">Verifying table QR…</p>
      </div>
    );
  }

  if (!signedEntryToken) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<QrCode className="h-5 w-5 text-[var(--df-accent)]" />}
          title="Scan your table QR code"
          description="To protect table accuracy, ordering starts by scanning the signed QR code placed on your restaurant table."
        />
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-8">
      <div className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-6 sm:p-8 shadow-[var(--df-shadow-sm)]">
        <Eyebrow tone="accent" className="mb-3">
          Table-Side QR Ordering
        </Eyebrow>

        <h1 className="df-type-section text-[var(--df-ink-primary)]">
          {devContext ? devContext.restaurantName : 'Welcome to your table'}
        </h1>
        <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1.5">
          Enter your name and mobile number to open the live digital menu — no app download or password needed.
        </p>

        {devContext && (
          <div className="mt-4 flex items-center gap-2">
            <StatusBadge tone="accent" dot>
              Table {devContext.tableNumber}
            </StatusBadge>
            <StatusBadge tone="neutral">QR Verified</StatusBadge>
          </div>
        )}

        {sessionExpiredReason && !serverError && (
          <div
            role="status"
            className="mt-5 rounded-[var(--df-radius-md)] bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900"
          >
            Your previous dining session expired. Enter your details below to resume ordering.
          </div>
        )}

        {serverError && <ErrorState title="Could not open menu" message={serverError} className="mt-5" />}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <TextField
            id="guest-name"
            label="Your Name"
            autoComplete="name"
            placeholder="e.g. Ananya Rao"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={fieldErrors.name}
            disabled={submitting}
          />

          <TextField
            id="guest-mobile"
            label="Mobile Number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="e.g. 9876543210"
            hint="Used only for your table order updates and bill reference."
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            error={fieldErrors.mobileNumber}
            disabled={submitting}
          />

          <Button type="submit" variant="accent" size="lg" disabled={submitting} className="w-full mt-2">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Opening Menu…
              </>
            ) : (
              <>
                View Digital Menu <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--df-border-subtle)] flex items-center gap-2 text-[11px] text-[var(--df-ink-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--df-accent)] shrink-0" />
          <span>Your session is securely scoped to this restaurant table only.</span>
        </div>
      </div>
    </div>
  );
};
