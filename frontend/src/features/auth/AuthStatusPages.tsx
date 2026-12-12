import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { resolveDefaultRouteForRole } from '@/lib/permissions/rbac';
import { EmptyState } from '@/components/shared/FeedbackStates';
import { Button } from '@/components/ui/Button';

export const SessionExpiredPage: React.FC = () => {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] flex items-center justify-center p-6">
      <EmptyState
        className="max-w-md w-full"
        icon={<Clock className="h-5 w-5 text-[var(--df-accent)]" />}
        title="Your session has expired"
        description="For account security, your DineFlow staff session timed out or was revoked. Please sign in again to continue."
        action={
          <Link to="/auth/login" state={from ? { from } : undefined}>
            <Button variant="accent" size="md">
              Sign In Again
            </Button>
          </Link>
        }
      />
    </div>
  );
};

export const UnauthorizedPage: React.FC = () => (
  <div className="min-h-screen bg-[var(--df-bg-ivory)] flex items-center justify-center p-6">
    <EmptyState
      className="max-w-md w-full"
      icon={<Lock className="h-5 w-5 text-[var(--df-accent)]" />}
      title="Authentication Required (401)"
      description="You need to sign in with an authorized DineFlow staff account to access this page."
      action={
        <Link to="/auth/login">
          <Button variant="charcoal" size="md">
            Go to Sign In
          </Button>
        </Link>
      }
    />
  </div>
);

export const AccessDeniedPage: React.FC = () => {
  const { user, logout } = useAuth();
  const home = resolveDefaultRouteForRole(user?.role);

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] flex items-center justify-center p-6">
      <EmptyState
        className="max-w-md w-full"
        icon={<ShieldAlert className="h-5 w-5 text-[var(--df-accent)]" />}
        title="Access Denied (403)"
        description={
          user
            ? `Your account role (${user.role}) does not include the permissions required for this workspace.`
            : 'You do not have permission to access this resource.'
        }
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link to={home}>
              <Button variant="charcoal" size="md">
                My Workspace
              </Button>
            </Link>
            {user && (
              <Button variant="outline" size="md" onClick={logout}>
                Sign Out
              </Button>
            )}
          </div>
        }
      />
    </div>
  );
};
