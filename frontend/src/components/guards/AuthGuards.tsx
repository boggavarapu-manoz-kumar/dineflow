import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-[#FAF8F3] gap-3">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#EAE6DC] border-t-[#141518]" />
        <p className="text-xs font-medium text-[#575B63]">Verifying workspace session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export const RoleGuard: React.FC<{
  allowedRoles: string[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user } = useAuth();

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 bg-[#FAF8F3]">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EAE6DC] p-8 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-[#141518]">403 - Access Denied</h2>
          <p className="text-sm text-[#575B63] mt-2 leading-relaxed">
            Your account role ({user?.role || 'Guest'}) lacks the permissions required to view this operational portal.
          </p>
          <div className="mt-6">
            <Link to="/">
              <Button variant="primary" pill>
                <ArrowLeft className="w-4 h-4" />
                Return to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
