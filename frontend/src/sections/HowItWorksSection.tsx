import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';
import { Container, SectionHeading } from '@/components/ui';
import { MotionReveal } from '@/components/ui/MotionReveal';
import { WorkflowStepPreview } from '@/components/media/ProductPreviewFrames';
import { HOW_IT_WORKS_STEPS } from '@/data/homepageContent';
import { motionTokens } from '@/design-system/tokens';
import { cn } from '@/design-system/cn';

export const HowItWorksSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStep = HOW_IT_WORKS_STEPS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-28 border-b border-[var(--df-border-subtle)]"
    >
      <Container width="default">
        <MotionReveal>
          <SectionHeading
            eyebrow="How DineFlow Works"
            eyebrowIndex="01"
            title="Four clear steps from table QR to"
            accentWord="served."
            description="Designed so seated guests can order naturally in seconds while hotel and restaurant teams stay completely in sync."
          />
        </MotionReveal>

        <div className="mt-12 sm:mt-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Interactive 4-Step Editorial Rail */}
          <div className="lg:col-span-6 divide-y divide-[var(--df-border-subtle)] border-y border-[var(--df-border-subtle)]">
            {HOW_IT_WORKS_STEPS.map((step, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-pressed={isActive}
                  className={cn(
                    'relative w-full text-left py-6 px-4 sm:px-5 transition-colors duration-[var(--df-duration-fast)] cursor-pointer',
                    isActive ? 'bg-[var(--df-bg-cream)]/65' : 'hover:bg-[var(--df-bg-cream)]/30'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="workflow-active-rail"
                      aria-hidden="true"
                      transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
                      className="absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--df-accent)]"
                    />
                  )}
                  <div className="flex items-baseline gap-4">
                    <span
                      className={cn(
                        'df-type-label shrink-0',
                        isActive ? 'text-[var(--df-accent)]' : 'text-[var(--df-ink-muted)]'
                      )}
                    >
                      {step.number}
                    </span>
                    <div className="flex-1">
                      <span className="block df-type-label text-[var(--df-ink-muted)] mb-1">
                        {step.label}
                      </span>
                      <h3 className="df-type-subheading text-[var(--df-ink-primary)]">
                        {step.title}
                      </h3>
                      <p className="mt-2 df-type-supporting text-[var(--df-ink-secondary)]">
                        {step.description}
                      </p>
                      {isActive && (
                        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
                          {step.highlights.map((h) => (
                            <li
                              key={h}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--df-ink-primary)]"
                            >
                              <Check className="h-3.5 w-3.5 text-[var(--df-accent)]" />
                              {h}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Synchronized Product Preview Stage */}
          <div className="lg:col-span-6 lg:sticky lg:top-28">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
              >
                <WorkflowStepPreview stepId={activeStep.id} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Container>
    </section>
  );
};
