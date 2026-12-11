import React from 'react';
import { cn } from '@/design-system/cn';
import { Eyebrow } from './Eyebrow';

export interface SectionHeadingProps {
  eyebrow?: string;
  eyebrowIndex?: string;
  title: React.ReactNode;
  accentWord?: string;
  description?: string;
  level?: 'hero' | 'main' | 'section' | 'subheading';
  align?: 'left' | 'center';
  tone?: 'light' | 'dark';
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  eyebrowIndex,
  title,
  accentWord,
  description,
  level = 'section',
  align = 'left',
  tone = 'light',
  className,
}) => {
  const Tag = level === 'hero' || level === 'main' ? 'h1' : level === 'section' ? 'h2' : 'h3';
  const typeClass =
    level === 'hero'
      ? 'df-type-hero'
      : level === 'main'
        ? 'df-type-main'
        : level === 'section'
          ? 'df-type-section'
          : 'df-type-subheading';

  return (
    <div
      className={cn(
        'flex flex-col',
        align === 'center' ? 'items-center text-center mx-auto max-w-2xl' : 'items-start text-left max-w-2xl',
        className
      )}
    >
      {eyebrow && (
        <Eyebrow
          index={eyebrowIndex}
          tone={tone === 'dark' ? 'dark' : 'default'}
          className="mb-4"
        >
          {eyebrow}
        </Eyebrow>
      )}
      <Tag
        className={cn(
          typeClass,
          tone === 'dark' ? 'text-[var(--df-ink-on-dark)]' : 'text-[var(--df-ink-primary)]'
        )}
      >
        {title}
        {accentWord && (
          <>
            {' '}
            <span className="df-serif-accent text-[var(--df-accent)]">{accentWord}</span>
          </>
        )}
      </Tag>
      {description && (
        <p
          className={cn(
            'df-type-body mt-4',
            tone === 'dark' ? 'text-[var(--df-ink-on-dark-muted)]' : 'text-[var(--df-ink-secondary)]'
          )}
        >
          {description}
        </p>
      )}
    </div>
  );
};
