import React from 'react';
import { Container, EditorialIndexList, SectionHeading } from '@/components/ui';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { PRODUCT_BENEFITS } from '@/data/homepageContent';

export const BenefitsSection: React.FC = () => (
  <section id="for-restaurants" className="py-20 sm:py-28">
    <Container width="default">
      <MotionReveal>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12 sm:mb-16">
          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="For Hotels & Restaurants"
              eyebrowIndex="03"
              title="Built for faster service and calmer"
              accentWord="operations."
            />
          </div>
          <div className="lg:col-span-5">
            <p className="df-type-body text-[var(--df-ink-secondary)]">
              Whether you run an independent dining room, a boutique hotel restaurant, or a
              multi-branch food group, DineFlow removes ordering bottlenecks at every table.
            </p>
          </div>
        </div>

        <EditorialIndexList items={PRODUCT_BENEFITS} />
      </MotionReveal>
    </Container>
  </section>
);
