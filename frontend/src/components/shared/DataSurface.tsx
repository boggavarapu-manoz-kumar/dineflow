import React from 'react';
import { cn } from '@/design-system/cn';

export const SurfaceCard: React.FC<{
  title?: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, headerAction, className, children }) => (
  <section
    className={cn(
      'rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] shadow-[var(--df-shadow-xs)]',
      className
    )}
  >
    {(title || headerAction) && (
      <div className="px-5 py-4 border-b border-[var(--df-border-subtle)] flex items-center justify-between gap-4">
        <div>
          {title && <h2 className="text-sm font-semibold text-[var(--df-ink-primary)]">{title}</h2>}
          {subtitle && <p className="text-xs text-[var(--df-ink-muted)] mt-0.5">{subtitle}</p>}
        </div>
        {headerAction}
      </div>
    )}
    <div className="p-5">{children}</div>
  </section>
);

export const StatTile: React.FC<{
  label: string;
  value: string;
  detail?: string;
}> = ({ label, value, detail }) => (
  <div className="rounded-[var(--df-radius-md)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-5">
    <p className="df-type-label text-[var(--df-ink-muted)]">{label}</p>
    <p className="df-type-stat text-[var(--df-ink-primary)] mt-2">{value}</p>
    {detail && <p className="text-xs text-[var(--df-ink-secondary)] mt-1">{detail}</p>}
  </div>
);

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyMessage = 'No records available.',
}: {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyMessage?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-[var(--df-ink-muted)]">{emptyMessage}</div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--df-border-subtle)] bg-[var(--df-bg-ivory)]">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'py-3 px-4 df-type-label text-[var(--df-ink-muted)]',
                  col.align === 'right' && 'text-right'
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--df-border-subtle)]">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-[var(--df-bg-ivory)]/60 transition-colors">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    'py-3.5 px-4 text-[var(--df-ink-primary)]',
                    col.align === 'right' && 'text-right font-mono'
                  )}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
