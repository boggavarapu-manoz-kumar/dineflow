import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { BrandMark } from '@/components/layout/SiteHeader';

export const CustomerLayout: React.FC = () => (
  <div className="min-h-screen bg-[var(--df-bg-ivory)] text-[var(--df-ink-primary)] flex flex-col">
    <header className="sticky top-0 z-30 h-15 bg-[var(--df-bg-ivory)]/95 backdrop-blur-md border-b border-[var(--df-border-subtle)] px-4">
      <div className="max-w-lg mx-auto h-full flex items-center justify-between">
        <BrandMark />
        <nav aria-label="Customer ordering navigation" className="flex items-center gap-4 text-xs font-medium text-[var(--df-ink-secondary)]">
          <Link to="/customer/menu" className="hover:text-[var(--df-ink-primary)]">
            Menu
          </Link>
          <Link to="/customer/cart" className="hover:text-[var(--df-ink-primary)]">
            Cart
          </Link>
          <Link to="/customer/orders" className="hover:text-[var(--df-ink-primary)]">
            Orders
          </Link>
        </nav>
      </div>
    </header>
    <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6">
      <Outlet />
    </main>
  </div>
);
