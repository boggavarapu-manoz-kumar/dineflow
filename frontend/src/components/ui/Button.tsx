import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'gold' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  pill?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading = false, pill = false, disabled, children, ...props }, ref) => {
    const base = cn(
      'inline-flex items-center justify-center font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none',
      pill ? 'rounded-full' : 'rounded-xl'
    );

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-[#141518] text-white hover:bg-[#26282E] shadow-sm active:scale-[0.98]',
      gold: 'bg-[#F5B800] text-[#141518] hover:bg-[#E0A600] shadow-sm shadow-[#F5B800]/25 active:scale-[0.98]',
      secondary: 'bg-[#F4F1EA] text-[#141518] hover:bg-[#EAE5D9] active:scale-[0.98]',
      outline: 'border border-[#D9D3C5] bg-white text-[#141518] hover:bg-[#FAF8F3] hover:border-[#BDB5A3]',
      ghost: 'bg-transparent text-[#575B63] hover:text-[#141518] hover:bg-[#F4F1EA]',
      danger: 'bg-[#C81E1E] text-white hover:bg-[#A61818] shadow-sm active:scale-[0.98]',
      // Preserved variant alias upgraded to DineFlow's warm golden-amber primary brand accent
      emerald: 'bg-[#F5B800] text-[#141518] hover:bg-[#E0A600] shadow-sm shadow-[#F5B800]/25 active:scale-[0.98]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'text-xs px-3.5 py-2 gap-1.5',
      md: 'text-sm px-4.5 py-2.5 gap-2',
      lg: 'text-sm sm:text-base px-6 py-3.5 gap-2.5',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: 'default' | 'subtle' | 'dark';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, label, variant = 'default', children, ...props }, ref) => {
    const styles = {
      default: 'bg-white border border-[#EAE6DC] text-[#141518] hover:bg-[#FAF8F3]',
      subtle: 'bg-[#F4F1EA] text-[#141518] hover:bg-[#EAE5D9]',
      dark: 'bg-[#141518] text-white hover:bg-[#26282E]',
    };
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        className={cn(
          'inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors cursor-pointer disabled:opacity-50',
          styles[variant],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
IconButton.displayName = 'IconButton';
