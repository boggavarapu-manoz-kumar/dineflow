import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/layout/SiteHeader';
import { Eyebrow } from '@/components/ui/Eyebrow';

export interface AuthShellProps {
  eyebrow: string;
  headline: string;
  accentWord?: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  eyebrow,
  headline,
  accentWord,
  subtitle,
  children,
}) => (
  <div className="min-h-screen bg-[var(--df-bg-ivory)] grid grid-cols-1 lg:grid-cols-12">
    {/* Editorial Near-Black Left Panel */}
    <aside className="hidden lg:flex lg:col-span-5 bg-[var(--df-bg-near-black)] text-[var(--df-ink-on-dark)] p-12 flex-col justify-between">
      <BrandMark tone="dark" />

      <div className="max-w-md">
        <Eyebrow tone="dark" className="mb-5">
          {eyebrow}
        </Eyebrow>
        <h1 className="df-type-main text-[var(--df-ink-on-dark)]">
          {headline}
          {accentWord && (
            <>
              {' '}
              <span className="df-serif-accent text-[var(--df-accent)]">{accentWord}</span>
            </>
          )}
        </h1>
        <p className="df-type-supporting text-[var(--df-ink-on-dark-muted)] mt-4">{subtitle}</p>
      </div>

      <div className="flex items-center gap-2 text-xs text-[var(--df-ink-on-dark-muted)]">
        <ShieldCheck className="h-4 w-4 text-[var(--df-accent)] shrink-0" />
        <span>HttpOnly cookie session rotation · Role-scoped workspace access</span>
      </div>
    </aside>

    {/* Right Form Column */}
    <main className="lg:col-span-7 flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-20">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-8 lg:hidden">
          <BrandMark />
        </div>

        <div className="rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] p-7 sm:p-9 shadow-[var(--df-shadow-sm)]">
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-[var(--df-ink-muted)]">
          <Link to="/" className="underline underline-offset-4 hover:text-[var(--df-ink-primary)]">
            Return to DineFlow Homepage
          </Link>
        </p>
      </div>
    </main>
  </div>
);
