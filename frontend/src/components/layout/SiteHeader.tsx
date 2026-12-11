import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { cn } from '@/design-system/cn';
import { Container } from '@/components/ui/Container';
import { Button } from '@/components/ui/Button';
import { motionTokens } from '@/design-system/tokens';

export interface NavItem {
  label: string;
  href: string;
}

export interface SiteHeaderProps {
  navItems: NavItem[];
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  className?: string;
}

export const BrandMark: React.FC<{ tone?: 'light' | 'dark' }> = ({ tone = 'light' }) => (
  <a
    href="#top"
    className={cn(
      'inline-flex items-center gap-2.5 group',
      tone === 'dark' ? 'text-[var(--df-ink-on-dark)]' : 'text-[var(--df-ink-primary)]'
    )}
    aria-label="DineFlow Home"
  >
    <span className="h-7 w-7 rounded-[var(--df-radius-sm)] bg-[var(--df-accent)] flex items-center justify-center shrink-0 transition-transform duration-[var(--df-duration-fast)] group-hover:scale-[1.04]">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="4.5" height="4.5" rx="1" fill="#FFFFFF" />
        <rect x="8" y="1.5" width="4.5" height="4.5" rx="1" fill="#FFFFFF" fillOpacity="0.65" />
        <rect x="1.5" y="8" width="4.5" height="4.5" rx="1" fill="#FFFFFF" fillOpacity="0.65" />
        <circle cx="10.25" cy="10.25" r="2.25" fill="#FFFFFF" />
      </svg>
    </span>
    <span className="text-[1.0625rem] font-semibold tracking-[-0.025em]">DineFlow</span>
  </a>
);

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  navItems,
  primaryAction,
  secondaryAction,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 h-[72px] transition-[background-color,box-shadow] duration-[var(--df-duration-base)]',
        scrolled
          ? 'bg-[var(--df-bg-ivory)]/96 backdrop-blur-md shadow-[var(--df-shadow-xs)] border-b border-[var(--df-border-subtle)]'
          : 'bg-[var(--df-bg-ivory)]/90 backdrop-blur-sm border-b border-[var(--df-border-subtle)]',
        className
      )}
    >
      <Container width="default" className="h-full flex items-center justify-between gap-6">
        <BrandMark />

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="df-type-nav text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] transition-colors duration-[var(--df-duration-fast)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {secondaryAction && (
            <Button variant="ghost" size="sm" href={secondaryAction.href}>
              {secondaryAction.label}
            </Button>
          )}
          {primaryAction && (
            <Button variant="charcoal" size="sm" href={primaryAction.href}>
              {primaryAction.label}
            </Button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden h-11 w-11 rounded-[var(--df-radius-sm)] border border-[var(--df-border-subtle)] flex items-center justify-center text-[var(--df-ink-primary)] cursor-pointer"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </Container>

      {/* Restrained 2px reading progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="h-[2px] w-full origin-left bg-[var(--df-accent)]/85"
      />

      {/* Animated Mobile Navigation Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: motionTokens.duration.fast, ease: motionTokens.ease.editorial }}
            className="md:hidden bg-[var(--df-bg-ivory)] border-b border-[var(--df-border-subtle)] px-5 py-6 shadow-[var(--df-shadow-md)]"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-4">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="df-type-nav py-1.5 text-[var(--df-ink-primary)]"
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-4 mt-2 border-t border-[var(--df-border-subtle)] flex flex-col gap-2.5">
                {secondaryAction && (
                  <Button variant="outline" size="md" href={secondaryAction.href} onClick={() => setOpen(false)}>
                    {secondaryAction.label}
                  </Button>
                )}
                {primaryAction && (
                  <Button variant="charcoal" size="md" href={primaryAction.href} onClick={() => setOpen(false)}>
                    {primaryAction.label}
                  </Button>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
