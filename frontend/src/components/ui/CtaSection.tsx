import React from 'react';
import { cn } from '@/design-system/cn';
import { Container } from './Container';
import { Eyebrow } from './Eyebrow';

export interface CtaSectionProps {
  eyebrow?: string;
  title: React.ReactNode;
  accentWord?: string;
  description?: string;
  actions: React.ReactNode;
  surface?: 'dark' | 'cream';
  className?: string;
}

export const CtaSection: React.FC<CtaSectionProps> = ({
  eyebrow,
  title,
  accentWord,
  description,
  actions,
  surface = 'dark',
  className,
}) => {
  const isDark = surface === 'dark';

  return (
    <section
      className={cn(
        'py-20 sm:py-28',
        isDark
          ? 'bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)]'
          : 'bg-[var(--df-bg-cream)] text-[var(--df-ink-primary)] border-y border-[var(--df-border-subtle)]',
        className
      )}
    >
      <Container width="default">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-8">
            {eyebrow && (
              <Eyebrow tone={isDark ? 'dark' : 'default'} className="mb-5">
                {eyebrow}
              </Eyebrow>
            )}
            <h2 className="df-type-main">
              {title}
              {accentWord && (
                <>
                  {' '}
                  <span className="df-serif-accent text-[var(--df-accent)]">{accentWord}</span>
                </>
              )}
            </h2>
            {description && (
              <p
                className={cn(
                  'df-type-body mt-4 max-w-xl',
                  isDark ? 'text-[var(--df-ink-on-dark-muted)]' : 'text-[var(--df-ink-secondary)]'
                )}
              >
                {description}
              </p>
            )}
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">{actions}</div>
        </div>
      </Container>
    </section>
  );
};
