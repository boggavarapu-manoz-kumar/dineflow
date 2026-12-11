import React from 'react';
import { cn } from '@/design-system/cn';

export type ButtonVariant = 'accent' | 'charcoal' | 'outline' | 'ghost' | 'inverted';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: string;
}

const variantClasses: Record<ButtonVariant, string> = {
  accent:
    'bg-[var(--df-accent)] text-[var(--df-accent-ink)] hover:bg-[var(--df-accent-hover)] shadow-[var(--df-shadow-xs)]',
  charcoal:
    'bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] hover:bg-[var(--df-bg-charcoal)] shadow-[var(--df-shadow-xs)]',
  outline:
    'bg-transparent text-[var(--df-ink-primary)] border border-[var(--df-border-strong)] hover:border-[var(--df-ink-primary)] hover:bg-[var(--df-bg-surface)]',
  ghost:
    'bg-transparent text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] hover:bg-[var(--df-bg-cream)]',
  inverted:
    'bg-[var(--df-bg-ivory)] text-[var(--df-ink-primary)] hover:bg-[var(--df-bg-surface)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-13 px-7 text-[0.9375rem] gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'charcoal',
  size = 'md',
  href,
  className,
  children,
  type = 'button',
  ...props
}) => {
  const classes = cn(
    'df-type-button inline-flex items-center justify-center rounded-[var(--df-radius-pill)]',
    'transition-[background-color,color,border-color,transform] duration-[var(--df-duration-fast)]',
    'active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none cursor-pointer select-none',
    variantClasses[variant],
    sizeClasses[size],
    className
  );

  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
};
