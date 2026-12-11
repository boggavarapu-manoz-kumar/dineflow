import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';
import { Container, ImageContainer, SectionHeading, SplitFeature } from '@/components/ui';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { ProductShowcaseStage } from '@/components/media/ProductPreviewFrames';
import { PRODUCT_SHOWCASE_VIEWS } from '@/data/homepageContent';
import { motionTokens } from '@/design-system/tokens';
import { cn } from '@/design-system/cn';

export const ProductShowcaseSection: React.FC = () => {
  const [activeId, setActiveId] = useState<'guest' | 'orders' | 'kitchen' | 'staff'>('guest');
  const current = PRODUCT_SHOWCASE_VIEWS.find((v) => v.id === activeId) || PRODUCT_SHOWCASE_VIEWS[0];

  return (
    <section
      id="features"
      className="py-20 sm:py-28 bg-[var(--df-bg-cream)] border-b border-[var(--df-border-subtle)]"
    >
      <Container width="default">
        {/* Editorial Context Band with Real Generated Restaurant Photography */}
        <MotionReveal>
          <SplitFeature
            proportion="5/7"
            mediaPosition="left"
            className="pb-16 sm:pb-20 border-b border-[var(--df-border-strong)]/60"
            media={
              <ImageContainer
                src="/media/dining-story.jpg"
                webpSrc="/media/dining-story.webp"
                mobileWebpSrc="/media/dining-story-sm.webp"
                width={1024}
                height={768}
                alt="Upscale hotel dining table set with plated food and minimalist QR standee"
                aspect="4/3"
                caption="Built for real dining rooms—where calm table service matters as much as kitchen speed."
              />
            }
            content={
              <SectionHeading
                eyebrow="Connected Platform"
                eyebrowIndex="02"
                title="One system linking table, floor, and"
                accentWord="kitchen."
                description="DineFlow eliminates the gap between what a guest orders at the table and what the kitchen prepares—so waiters spend less time transcribing tickets and more time hosting."
              />
            }
          />
        </MotionReveal>

        {/* Interactive Product Showcase Tabs */}
        <div className="pt-16 sm:pt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Product Showcase"
              title="Explore every role in the"
              accentWord="ordering flow."
            />

            <div
              role="tablist"
              aria-label="DineFlow product views"
              className="flex flex-wrap gap-2"
            >
              {PRODUCT_SHOWCASE_VIEWS.map((view) => {
                const selected = view.id === activeId;
                return (
                  <button
                    key={view.id}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => setActiveId(view.id)}
                    className={cn(
                      'relative px-4 py-2 rounded-[var(--df-radius-pill)] text-xs font-semibold transition-colors duration-[var(--df-duration-fast)] cursor-pointer',
                      selected
                        ? 'text-[var(--df-ink-on-dark)]'
                        : 'bg-[var(--df-bg-ivory)] text-[var(--df-ink-secondary)] border border-[var(--df-border-subtle)] hover:border-[var(--df-ink-primary)]'
                    )}
                  >
                    {selected && (
                      <motion.span
                        layoutId="showcase-active-tab"
                        aria-hidden="true"
                        transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
                        className="absolute inset-0 rounded-[var(--df-radius-pill)] bg-[var(--df-bg-near-black)]"
                      />
                    )}
                    <span className="relative z-10">{view.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              role="tabpanel"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
              className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
            >
              <div className="lg:col-span-5">
                <span className="df-type-label text-[var(--df-accent)]">{current.eyebrow}</span>
                <h3 className="df-type-section text-[var(--df-ink-primary)] mt-3">
                  {current.title}
                </h3>
                <p className="df-type-body text-[var(--df-ink-secondary)] mt-4">
                  {current.description}
                </p>
                <ul className="mt-6 space-y-3">
                  {current.capabilities.map((cap) => (
                    <li
                      key={cap}
                      className="flex items-start gap-2.5 df-type-supporting text-[var(--df-ink-primary)]"
                    >
                      <Check className="h-4 w-4 text-[var(--df-accent)] shrink-0 mt-1" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-7">
                <ProductShowcaseStage viewId={current.id} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </Container>
    </section>
  );
};
