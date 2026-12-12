import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { motionTokens } from '@/design-system/tokens';
import { cn } from '@/design-system/cn';

export interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export const Modal: React.FC<OverlayProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  className,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#100F0E]/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full max-w-lg rounded-[var(--df-radius-lg)] bg-[var(--df-bg-surface)] border border-[var(--df-border-subtle)] shadow-[var(--df-shadow-lg)] overflow-hidden',
              className
            )}
          >
            <div className="px-6 py-4 border-b border-[var(--df-border-subtle)] flex items-start justify-between gap-4">
              <div>
                <h2 className="df-type-subheading text-[var(--df-ink-primary)]">{title}</h2>
                {description && (
                  <p className="text-xs text-[var(--df-ink-muted)] mt-0.5">{description}</p>
                )}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="h-9 w-9 rounded-full border border-[var(--df-border-subtle)] flex items-center justify-center text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const Drawer: React.FC<OverlayProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  className,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#100F0E]/60 backdrop-blur-xs flex justify-end"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'h-full w-full max-w-md bg-[var(--df-bg-surface)] border-l border-[var(--df-border-subtle)] shadow-[var(--df-shadow-lg)] flex flex-col',
              className
            )}
          >
            <div className="px-6 py-4 border-b border-[var(--df-border-subtle)] flex items-start justify-between gap-4">
              <div>
                <h2 className="df-type-subheading text-[var(--df-ink-primary)]">{title}</h2>
                {description && (
                  <p className="text-xs text-[var(--df-ink-muted)] mt-0.5">{description}</p>
                )}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="h-9 w-9 rounded-full border border-[var(--df-border-subtle)] flex items-center justify-center text-[var(--df-ink-secondary)] hover:text-[var(--df-ink-primary)] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 flex-1 overflow-y-auto">{children}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
