import React from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/design-system/cn';
import { Button } from '@/components/ui/Button';

export type StatusTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'dark';

const toneClasses: Record<StatusTone, string> = {
  neutral: 'bg-[var(--df-bg-cream)] text-[var(--df-ink-secondary)] border-[var(--df-border-subtle)]',
  accent: 'bg-[var(--df-accent-soft)] text-[var(--df-accent)] border-[var(--df-accent-border)]',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  dark: 'bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] border-white/15',
};

export const StatusBadge: React.FC<{
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ tone = 'neutral', dot = false, className, children }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--df-radius-pill)] border text-xs font-medium',
      toneClasses[tone],
      className
    )}
  >
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
    {children}
  </span>
);

export const LoadingSpinner: React.FC<{ label?: string; className?: string }> = ({
  label = 'Loading…',
  className,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={cn('inline-flex items-center gap-2.5 text-sm text-[var(--df-ink-secondary)]', className)}
  >
    <Loader2 className="h-4 w-4 animate-spin text-[var(--df-accent)]" />
    <span>{label}</span>
  </div>
);

export const PageSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div role="status" aria-label="Loading workspace" className="space-y-4 animate-pulse">
    <div className="h-8 w-56 rounded-[var(--df-radius-sm)] bg-[var(--df-bg-cream)]" />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-28 rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)]"
        />
      ))}
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}> = ({ title, description, action, icon, className }) => (
  <div
    className={cn(
      'rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-10 text-center',
      className
    )}
  >
    <div className="h-11 w-11 rounded-full bg-[var(--df-bg-cream)] text-[var(--df-ink-muted)] flex items-center justify-center mx-auto mb-4">
      {icon || <Inbox className="h-5 w-5" />}
    </div>
    <h3 className="df-type-subheading text-[var(--df-ink-primary)]">{title}</h3>
    <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-1.5 max-w-md mx-auto">
      {description}
    </p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}> = ({ title = 'Unable to load data', message, onRetry, className }) => (
  <div
    role="alert"
    className={cn(
      'rounded-[var(--df-radius-md)] bg-red-50/80 border border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
      className
    )}
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-red-900">{title}</p>
        <p className="text-xs text-red-700 mt-0.5">{message}</p>
      </div>
    </div>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" /> Retry
      </Button>
    )}
  </div>
);
