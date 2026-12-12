import React from 'react';
import { Outlet } from 'react-router-dom';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { NAV_LINKS } from '@/data/homepageContent';

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { label: 'Overview', href: '#product' },
      { label: 'Product Film', href: '#product-film' },
      { label: 'How it works', href: '#how-it-works' },
    ],
  },
  {
    heading: 'Platform',
    links: [
      { label: 'Guest Ordering', href: '#features' },
      { label: 'Kitchen & Floor Sync', href: '#features' },
      { label: 'For Restaurants', href: '#for-restaurants' },
    ],
  },
  {
    heading: 'Get Started',
    links: [{ label: 'Book a Demo', href: '#book-demo' }],
  },
];

export const PublicLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <div id="top" className="min-h-screen bg-[var(--df-bg-ivory)] text-[var(--df-ink-primary)]">
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-[var(--df-bg-near-black)] focus:text-[var(--df-ink-on-dark)]"
    >
      Skip to content
    </a>

    <SiteHeader
      navItems={NAV_LINKS}
      primaryAction={{ label: 'Book a Demo', href: '#book-demo' }}
    />

    <main id="main-content">{children || <Outlet />}</main>

    <SiteFooter columns={FOOTER_COLUMNS} />
  </div>
);
