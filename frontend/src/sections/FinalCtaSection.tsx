import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button, CtaSection } from '@/components/ui';

export const FinalCtaSection: React.FC = () => {
  const [requested, setRequested] = useState(false);

  return (
    <div id="book-demo">
      <CtaSection
        surface="dark"
        eyebrow="Get Started with DineFlow"
        title="Give every table a better way to"
        accentWord="order."
        description="See how DineFlow fits your hotel dining room, restaurant tables, and kitchen workflow in a focused live walkthrough."
        actions={
          requested ? (
            <div
              role="status"
              className="rounded-[var(--df-radius-md)] bg-white/8 border border-white/15 px-5 py-4 text-sm text-[var(--df-ink-on-dark)] flex items-start gap-3 max-w-sm"
            >
              <CheckCircle2 className="h-5 w-5 text-[var(--df-accent)] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Walkthrough preview ready</p>
                <p className="text-xs text-[var(--df-ink-on-dark-muted)] mt-1">
                  Explore the 6-scene product film above or connect your onboarding endpoint when
                  publishing to production.
                </p>
              </div>
            </div>
          ) : (
            <Button variant="accent" size="lg" onClick={() => setRequested(true)}>
              Book a Demo <ArrowRight className="h-4 w-4" />
            </Button>
          )
        }
      />
    </div>
  );
};
