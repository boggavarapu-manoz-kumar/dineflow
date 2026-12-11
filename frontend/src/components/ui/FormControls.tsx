import * as React from 'react';
import { Eye, EyeOff, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, hint, error, leadingIcon, trailingElement, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold text-[#141518]">
            {label}
          </label>
        )}
        <div className="relative">
          {leadingIcon && (
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#848890] pointer-events-none flex items-center">
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            className={cn(
              'w-full bg-white border rounded-xl py-2.5 text-sm text-[#141518] placeholder-[#848890] transition-colors',
              'focus:outline-none focus:ring-2 focus:ring-[#F5B800]/60 focus:border-[#E0A600] disabled:bg-[#F4F1EA] disabled:cursor-not-allowed',
              error ? 'border-red-400' : 'border-[#EAE6DC] hover:border-[#D9D3C5]',
              leadingIcon ? 'pl-10' : 'pl-3.5',
              trailingElement ? 'pr-10' : 'pr-3.5',
              className
            )}
            {...props}
          />
          {trailingElement && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              {trailingElement}
            </span>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-xs text-red-600 font-medium">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[11px] text-[#848890]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type' | 'trailingElement'>>(
  (props, ref) => {
    const [visible, setVisible] = React.useState(false);
    return (
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        trailingElement={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="text-[#848890] hover:text-[#141518] transition-colors cursor-pointer"
          >
            {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        }
        {...props}
      />
    );
  }
);
PasswordInput.displayName = 'PasswordInput';

export const SearchInput: React.FC<Omit<InputProps, 'leadingIcon'>> = (props) => (
  <Input leadingIcon={<Search className="w-4 h-4" />} {...props} />
);

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-xs font-semibold text-[#141518]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'w-full bg-white border border-[#EAE6DC] rounded-xl px-3.5 py-2.5 text-sm text-[#141518]',
            'focus:outline-none focus:ring-2 focus:ring-[#F5B800]/60 focus:border-[#E0A600]',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
