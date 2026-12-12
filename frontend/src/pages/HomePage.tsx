import React, { Suspense, lazy } from 'react';
import { HeroSection } from '@/sections/HeroSection';

// Preserves the exact Phase 01–07 completed marketing homepage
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

const SectionFallback: React.FC = () => (
  <div className="min-h-[420px] bg-[var(--df-bg-ivory)]" aria-hidden="true" />
);

export const HomePage: React.FC = () => (
  <>
    <HeroSection />
    <Suspense fallback={<SectionFallback />}>
      <HowItWorksSection />
      <ProductShowcaseSection />
      <BenefitsSection />
      <FinalCtaSection />
    </Suspense>
  </>
);
