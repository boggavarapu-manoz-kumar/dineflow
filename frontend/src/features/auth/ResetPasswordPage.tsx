import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, Loader2 } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/shared/FeedbackStates';
import { TextField, validateFields } from '@/components/shared/FormControls';
import { AuthShell } from './AuthShell';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [resetToken, setResetToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    resetToken?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const errs = validateFields(
      { resetToken: resetToken.trim(), newPassword, confirmPassword },
      {
        resetToken: (v) => (!v ? 'Reset token is required.' : null),
        newPassword: (v) => (v.length < 8 ? 'Password must be at least 8 characters long.' : null),
        confirmPassword: (v) => (v !== newPassword ? 'Passwords do not match.' : null),
      }
    );
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await apiRequest('/auth/password/reset', {
        method: 'POST',
        authMode: 'none',
        body: { resetToken: resetToken.trim(), newPassword },
      });
      setStatusMessage('Password updated successfully. You may now sign in with your new password.');
    } catch (err) {
      if (err instanceof ApiError && (err.status === 501 || err.errorCode === 'PASSWORD_RESET_NOT_CONFIGURED')) {
        setStatusMessage(
          err.message ||
            'Self-service password reset is not enabled for this deployment. Please contact your hotel administrator.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reset password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Password Update"
      headline="Set a new"
      accentWord="password."
      subtitle="Use the recovery token issued by your administrator to set a new password (minimum 8 characters)."
    >
      <h2 className="df-type-section text-[var(--df-ink-primary)]">Reset password</h2>
      <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1">
        Enter your reset token and choose a strong new password.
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
          id="reset-token"
          label="Reset Token"
          value={resetToken}
          onChange={(e) => setResetToken(e.target.value)}
          error={fieldErrors.resetToken}
          disabled={submitting}
        />
        <TextField
          id="reset-password"
          label="New Password"
          type="password"
          autoComplete="new-password"
          hint="Minimum 8 characters."
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={fieldErrors.newPassword}
          disabled={submitting}
        />
        <TextField
          id="reset-confirm"
          label="Confirm New Password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
          disabled={submitting}
        />

        <Button type="submit" variant="accent" size="lg" disabled={submitting} className="w-full">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Updating…
            </>
          ) : (
            'Update Password'
          )}
        </Button>
      </form>

      <div className="mt-6 pt-4 border-t border-[var(--df-border-subtle)] text-xs">
        <Link to="/auth/login" className="inline-flex items-center gap-1.5 text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
      </div>
    </AuthShell>
  );
};
