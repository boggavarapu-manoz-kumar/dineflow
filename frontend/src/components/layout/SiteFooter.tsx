import React from 'react';
import { Container } from '@/components/ui/Container';
import { BrandMark } from './SiteHeader';

export interface FooterColumn {
  heading: string;
  links: Array<{ label: string; href: string }>;
}

export interface SiteFooterProps {
  columns: FooterColumn[];
  tagline?: string;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  columns,
  tagline = 'Multi-tenant QR food ordering system built for hotels, restaurants, dining rooms, and kitchens.',
}) => (
  <footer className="bg-[var(--df-bg-ivory)] border-t border-[var(--df-border-subtle)] pt-16 pb-12">
    <Container width="default">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[var(--df-border-subtle)]">
        <div className="md:col-span-5 max-w-sm">
          <BrandMark />
          <p className="df-type-supporting text-[var(--df-ink-secondary)] mt-4">{tagline}</p>
        </div>

        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
          {columns.map((col) => (
            <div key={col.heading}>
              <h3 className="df-type-label text-[var(--df-ink-muted)] mb-4">{col.heading}</h3>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="df-type-supporting text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] transition-colors duration-[var(--df-duration-fast)]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--df-ink-muted)]">
        <p>© {new Date().getFullYear()} DineFlow. All rights reserved.</p>
        <p className="font-mono">Hotel & Restaurant QR Food Ordering Platform</p>
      </div>
    </Container>
  </footer>
);
