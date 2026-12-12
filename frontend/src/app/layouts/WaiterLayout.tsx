import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ChefHat, LogOut } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { PERMISSIONS } from '@/lib/permissions/rbac';
import { BrandMark } from '@/components/layout/SiteHeader';
import { StatusBadge } from '@/components/shared/FeedbackStates';

export const WaiterLayout: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] text-[var(--df-ink-primary)]">
      <header className="sticky top-0 z-30 h-16 bg-[var(--df-bg-ivory)]/95 backdrop-blur-md border-b border-[var(--df-border-subtle)] px-4 sm:px-6">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandMark />
            <StatusBadge tone="accent">Waiter Floor</StatusBadge>
          </div>
          <div className="flex items-center gap-2">
            {hasPermission(PERMISSIONS.KITCHEN_VIEW) && (
              <Link
                to="/kitchen/kds"
                className="h-9 px-3 rounded-[var(--df-radius-pill)] border border-[var(--df-border-strong)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--df-bg-surface)]"
              >
                <ChefHat className="h-3.5 w-3.5" /> KDS
              </Link>
            )}
            <span className="hidden sm:inline text-xs text-[var(--df-ink-muted)]">
              {user?.fullName || user?.email}
            </span>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="h-9 w-9 rounded-full border border-[var(--df-border-subtle)] flex items-center justify-center text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
};
