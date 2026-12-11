import * as React from 'react';
import { AlertCircle, Inbox, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-[#EAE6DC]/70', className)} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon, title, description, action, className }) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[#D9D3C5] bg-white/70',
      className
    )}
  >
    <div className="w-12 h-12 rounded-2xl bg-[#FEF6D8] border border-[#F5DC82] text-[#7A5600] flex items-center justify-center mb-4">
      {icon || <Inbox className="w-6 h-6" />}
    </div>
    <h3 className="text-base font-bold text-[#141518]">{title}</h3>
    <p className="text-sm text-[#575B63] max-w-sm mt-1.5 leading-relaxed">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Something went wrong', message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-2xl border border-red-200 bg-red-50/70"
  >
    <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mb-3">
      <AlertCircle className="w-5 h-5" />
    </div>
    <h3 className="text-base font-bold text-red-900">{title}</h3>
    <p className="text-sm text-red-700 max-w-md mt-1">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
        Try Again
      </Button>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141518]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={cn('w-full bg-white rounded-3xl border border-[#EAE6DC] shadow-2xl overflow-hidden', maxWidthClass)}>
        <div className="flex items-start justify-between px-6 py-5 border-b border-[#EAE6DC] bg-[#FAF8F3]">
          <div>
            <h2 className="text-lg font-bold text-[#141518]">{title}</h2>
            {subtitle && <p className="text-xs text-[#575B63] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-white border border-[#EAE6DC] flex items-center justify-center text-[#575B63] hover:text-[#141518] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
