import React from 'react';
import { cn } from '@/design-system/cn';

const inputBase =
  'w-full rounded-[var(--df-radius-sm)] bg-[var(--df-bg-surface)] border border-[var(--df-border-strong)] px-3.5 text-sm text-[var(--df-ink-primary)] placeholder:text-[var(--df-ink-muted)] transition-colors duration-[var(--df-duration-fast)] focus:outline-none focus:border-[var(--df-ink-primary)] disabled:opacity-50';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField: React.FC<TextFieldProps> = ({
  id,
  label,
  error,
  hint,
  className,
  ...props
}) => {
  const inputId = id || `field-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-xs font-semibold text-[var(--df-ink-primary)]">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
        className={cn(inputBase, 'h-11', error && 'border-red-500 focus:border-red-600', className)}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-err`} role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-[var(--df-ink-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: Array<{ value: string; label: string }>;
  error?: string;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  id,
  label,
  options,
  error,
  className,
  ...props
}) => {
  const selectId = id || `select-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={selectId} className="block text-xs font-semibold text-[var(--df-ink-primary)]">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        className={cn(inputBase, 'h-11', error && 'border-red-500', className)}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};

export interface TextareaFieldProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export const TextareaField: React.FC<TextareaFieldProps> = ({
  id,
  label,
  error,
  className,
  ...props
}) => {
  const areaId = id || `textarea-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={areaId} className="block text-xs font-semibold text-[var(--df-ink-primary)]">
        {label}
      </label>
      <textarea
        id={areaId}
        aria-invalid={Boolean(error)}
        className={cn(inputBase, 'py-2.5 min-h-[96px]', error && 'border-red-500', className)}
        {...props}
      />
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
};

export type ValidatorFn<T> = (value: T) => string | null;

export function validateFields<T extends Record<string, unknown>>(
  values: T,
  rules: Partial<{ [K in keyof T]: ValidatorFn<T[K]> }>
): Partial<Record<keyof T, string>> {
  const errors: Partial<Record<keyof T, string>> = {};
  (Object.keys(rules) as Array<keyof T>).forEach((key) => {
    const fn = rules[key];
    if (fn) {
      const msg = fn(values[key]);
      if (msg) errors[key] = msg;
    }
  });
  return errors;
}
