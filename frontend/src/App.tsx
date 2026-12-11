import React, { Suspense, lazy } from 'react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { HeroSection } from '@/sections/HeroSection';
import { NAV_LINKS } from '@/data/homepageContent';

// Code-split below-the-fold sections so the initial hero paints immediately
const HowItWorksSection = lazy(() =>
  import('@/sections/HowItWorksSection').then((m) => ({ default: m.HowItWorksSection }))
);
const ProductShowcaseSection = lazy(() =>
  import('@/sections/ProductShowcaseSection').then((m) => ({ default: m.ProductShowcaseSection }))
);
const BenefitsSection = lazy(() =>
  import('@/sections/BenefitsSection').then((m) => ({ default: m.BenefitsSection }))
);
const FinalCtaSection = lazy(() =>
  import('@/sections/FinalCtaSection').then((m) => ({ default: m.FinalCtaSection }))
);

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

const SectionFallback: React.FC = () => (
  <div className="min-h-[420px] bg-[var(--df-bg-ivory)]" aria-hidden="true" />
);

export const App: React.FC = () => (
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

    <main id="main-content">
      <HeroSection />
      <Suspense fallback={<SectionFallback />}>
        <HowItWorksSection />
        <ProductShowcaseSection />
        <BenefitsSection />
        <FinalCtaSection />
      </Suspense>
    </main>

    <SiteFooter columns={FOOTER_COLUMNS} />
  </div>
);

export default App;
