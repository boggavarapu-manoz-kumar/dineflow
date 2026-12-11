import React from 'react';
import { cn } from '@/design-system/cn';

export interface EyebrowProps {
  children: React.ReactNode;
  index?: string;
  tone?: 'default' | 'accent' | 'dark';
  className?: string;
}

export const Eyebrow: React.FC<EyebrowProps> = ({
  children,
  index,
  tone = 'default',
  className,
}) => {
  const toneClass =
    tone === 'accent'
      ? 'text-[var(--df-accent)]'
      : tone === 'dark'
        ? 'text-[var(--df-ink-on-dark-muted)]'
        : 'text-[var(--df-ink-muted)]';

  return (
    <div className={cn('df-type-label inline-flex items-center gap-2.5', toneClass, className)}>
      {index && (
        <span className="text-[var(--df-accent)] font-medium" aria-hidden="true">
          {index}
        </span>
      )}
      <span
        className={cn(
          'inline-block h-px w-6',
          tone === 'dark' ? 'bg-[var(--df-border-dark)]' : 'bg-[var(--df-border-strong)]'
        )}
        aria-hidden="true"
      />
      <span>{children}</span>
    </div>
  );
};
