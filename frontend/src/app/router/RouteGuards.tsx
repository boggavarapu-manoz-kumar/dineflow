import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import { hasRole } from '@/lib/permissions/rbac';
import { PageSkeleton } from '@/components/shared/FeedbackStates';
import { AccessDeniedPage } from '@/features/auth/AuthStatusPages';

export interface ProtectedRouteProps {
  allowedRoles?: string[];
  requiredPermissions?: string[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requiredPermissions,
  children,
}) => {
  const { user, isAuthenticated, isLoading, sessionExpired, hasAnyPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--df-bg-ivory)] p-8 max-w-4xl mx-auto">
        <PageSkeleton rows={3} />
      </div>
    );
  }

  if (sessionExpired) {
    return <Navigate to="/auth/session-expired" state={{ from: location.pathname }} replace />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" state={{ from: location.pathname }} replace />;
  }

  const roleOk = !allowedRoles || allowedRoles.length === 0 || hasRole(user, allowedRoles);
  const permOk =
    !requiredPermissions ||
    requiredPermissions.length === 0 ||
    hasAnyPermission(requiredPermissions);

  if (!roleOk || !permOk) {
    return <AccessDeniedPage />;
  }

  return <>{children}</>;
};
