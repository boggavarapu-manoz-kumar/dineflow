import * as React from 'react';
import { cn } from '@/lib/utils';

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl border border-[#EAE6DC] bg-white p-6 shadow-[0_1px_3px_rgba(20,21,24,0.04)]',
        className
      )}
      {...props}
    />
  )
);
Card.displayName = 'Card';

export const Badge = ({
  className,
  variant = 'default',
  children,
}: {
  className?: string;
  variant?: 'default' | 'gold' | 'emerald' | 'navy' | 'warning' | 'error' | 'info';
  children: React.ReactNode;
}) => {
  const variants = {
    default: 'bg-[#F4F1EA] text-[#575B63] border-[#EAE6DC]',
    gold: 'bg-[#FEF6D8] text-[#7A5600] border-[#F5DC82]',
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    navy: 'bg-[#141518]/5 text-[#141518] border-[#D9D3C5]',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    error: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-blue-50 text-blue-800 border-blue-200',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
};

export const StatusIndicator: React.FC<{
  status: 'online' | 'reconnecting' | 'offline';
  label: string;
}> = ({ status, label }) => {
  const dot =
    status === 'online'
      ? 'bg-emerald-500'
      : status === 'reconnecting'
      ? 'bg-[#F5B800] animate-pulse'
      : 'bg-red-500';
  return (
    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#EAE6DC] text-xs font-medium text-[#575B63]">
      <span className={cn('w-2 h-2 rounded-full', dot)} aria-hidden="true" />
      {label}
    </span>
  );
};
