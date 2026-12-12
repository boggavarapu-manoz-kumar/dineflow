import React from 'react';
import { Outlet } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { BrandMark } from '@/components/layout/SiteHeader';
import { StatusBadge } from '@/components/shared/FeedbackStates';

export const KitchenLayout: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)]">
      <header className="sticky top-0 z-30 h-16 bg-[var(--df-bg-near-black)]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandMark tone="dark" />
            <StatusBadge tone="accent">Kitchen Display</StatusBadge>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-white/60">
              {user?.fullName || user?.email}
            </span>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
};
