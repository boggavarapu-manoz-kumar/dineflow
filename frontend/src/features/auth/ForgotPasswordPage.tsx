import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Info, Loader2 } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/shared/FeedbackStates';
import { TextField, validateFields } from '@/components/shared/FormControls';
import { AuthShell } from './AuthShell';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const errs = validateFields(
      { email: email.trim() },
      {
        email: (v) =>
          !v
            ? 'Email address is required.'
            : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
              ? 'Enter a valid work email address.'
              : null,
      }
    );
    setFieldError(errs.email);
    if (errs.email) return;

    setSubmitting(true);
    try {
      await apiRequest('/auth/password/forgot', {
        method: 'POST',
        authMode: 'none',
        body: { email: email.trim() },
      });
      setStatusMessage('If an account matches this email, password recovery instructions have been issued.');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 501 || err.errorCode === 'PASSWORD_RESET_NOT_CONFIGURED')) {
        setStatusMessage(
          err.message ||
            'Self-service password reset is not enabled for this deployment. Please contact your hotel administrator.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to process password recovery request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account Recovery"
      headline="Recover staff"
      accentWord="access."
      subtitle="Request a password reset link or contact your hotel administrator for managed credential recovery."
    >
      <h2 className="df-type-section text-[var(--df-ink-primary)]">Forgot password</h2>
      <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1">
        Enter your registered work email address.
      </p>

      {error && <ErrorState message={error} className="mt-5" />}

      {statusMessage && (
        <div
          role="status"
          className="mt-5 rounded-[var(--df-radius-md)] bg-[var(--df-bg-cream)] border border-[var(--df-border-strong)] p-4 flex items-start gap-3 text-xs text-[var(--df-ink-primary)]"
        >
          <Info className="h-4 w-4 text-[var(--df-accent)] shrink-0 mt-0.5" />
          <span>{statusMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <TextField
          id="forgot-email"
          label="Work Email"
          type="email"
          autoComplete="email"
          placeholder="name@restaurant.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldError}
          disabled={submitting}
        />

        <Button type="submit" variant="charcoal" size="lg" disabled={submitting} className="w-full">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
            </>
          ) : (
            'Request Recovery'
          )}
        </Button>
      </form>

      <div className="mt-6 pt-4 border-t border-[var(--df-border-subtle)] flex items-center justify-between text-xs">
        <Link to="/auth/login" className="inline-flex items-center gap-1.5 text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <Link to="/auth/reset-password" className="text-[var(--df-ink-secondary)] hover:text-[var(--df-accent)] underline underline-offset-4">
          Have a reset token?
        </Link>
      </div>
    </AuthShell>
  );
};
