import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthProvider';
import { BrandMark } from '@/components/layout/SiteHeader';
import { StatusBadge } from '@/components/shared/FeedbackStates';
import { cn } from '@/design-system/cn';

const PLATFORM_NAV = [
  { to: '/platform/dashboard', label: 'Platform Health', icon: <Activity className="h-4 w-4" /> },
  { to: '/platform/locks', label: 'ShedLock Leases', icon: <Lock className="h-4 w-4" /> },
];

export const PlatformLayout: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[var(--df-bg-ivory)] flex flex-col lg:flex-row">
      <aside className="lg:w-64 bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] p-5 flex flex-col justify-between shrink-0">
        <div>
          <BrandMark tone="dark" />
          <div className="mt-5 p-3 rounded-[var(--df-radius-md)] bg-white/5 border border-white/10">
            <p className="text-xs font-semibold truncate">{user?.fullName || user?.email}</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--df-accent)]" />
              <StatusBadge tone="accent">SUPER_ADMIN</StatusBadge>
            </div>
          </div>

          <nav aria-label="Platform administration" className="mt-6 space-y-1">
            {PLATFORM_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--df-radius-sm)] text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[var(--df-accent)] text-white'
                      : 'text-white/75 hover:bg-white/8 hover:text-white'
                  )
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={logout}
          className="mt-6 w-full h-10 rounded-[var(--df-radius-pill)] bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </aside>

      <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full">
        <Outlet />
      </main>
    </div>
  );
};
