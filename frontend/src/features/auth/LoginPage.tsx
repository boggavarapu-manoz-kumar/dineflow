import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { ApiError } from '@/lib/api/client';
import { resolveDefaultRouteForRole } from '@/lib/permissions/rbac';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/shared/FeedbackStates';
import { TextField, validateFields } from '@/components/shared/FormControls';
import { AuthShell } from './AuthShell';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const fromPath = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errors = validateFields(
      { identifier: identifier.trim(), password },
      {
        identifier: (v) => (!v ? 'Work email or username is required.' : null),
        password: (v) => (!v ? 'Password is required.' : null),
      }
    );
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      notify({
        title: `Signed in as ${user.fullName || user.email}`,
        description: `Role: ${user.role}`,
        tone: 'success',
      });
      const destination =
        fromPath && !fromPath.startsWith('/auth/') && fromPath !== '/'
          ? fromPath
          : resolveDefaultRouteForRole(user.role);
      navigate(destination, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setServerError('Too many sign-in attempts. Please wait a minute before trying again.');
      } else {
        setServerError(err instanceof Error ? err.message : 'Invalid email or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Staff & Operations Access"
      headline="Every service role, one"
      accentWord="connected"
      subtitle="Sign in to access your assigned workspace — Hotel Admin, Branch Operations, Waiter Floor, Kitchen Display, or Platform Oversight."
    >
      <h2 className="df-type-section text-[var(--df-ink-primary)]">Sign in</h2>
      <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1">
        Enter your DineFlow staff credentials to continue.
      </p>

      {serverError && <ErrorState title="Sign-in failed" message={serverError} className="mt-5" />}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <TextField
          id="login-identifier"
          label="Work Email"
          type="email"
          autoComplete="username"
          placeholder="name@restaurant.com"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={fieldErrors.identifier}
          disabled={submitting}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--df-ink-primary)]">
              Password
            </label>
            <Link
              to="/auth/forgot-password"
              className="text-xs text-[var(--df-ink-secondary)] hover:text-[var(--df-accent)] underline underline-offset-4"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.password)}
              className="w-full h-11 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] pl-3.5 pr-11 text-sm text-[var(--df-ink-primary)] placeholder:text-[var(--df-ink-muted)] focus:outline-none focus:border-[var(--df-ink-primary)] disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-[var(--df-ink-muted)] hover:text-[var(--df-ink-primary)] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p role="alert" className="text-xs text-red-700">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <Button type="submit" variant="accent" size="lg" disabled={submitting} className="w-full mt-2">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Sign In <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  );
};
