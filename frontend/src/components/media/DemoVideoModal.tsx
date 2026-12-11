import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { HeroDemoVideo } from './HeroDemoVideo';
import { motionTokens } from '@/design-system/tokens';

export interface DemoVideoModalProps {
  open: boolean;
  onClose: () => void;
}

export const DemoVideoModal: React.FC<DemoVideoModalProps> = ({ open, onClose }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="DineFlow product walkthrough film"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#100F0E]/82 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.editorial }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-[var(--df-radius-xl)] bg-[var(--df-bg-ivory)] border border-[var(--df-border-subtle)] p-4 sm:p-6 shadow-[var(--df-shadow-lg)]"
          >
            <div className="flex items-center justify-between gap-4 pb-4">
              <div>
                <span className="df-type-label text-[var(--df-accent)]">Product Film</span>
                <p className="text-sm font-semibold text-[var(--df-ink-primary)] mt-0.5">
                  DineFlow — Table QR to Kitchen Walkthrough
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close product film modal"
                className="h-9 w-9 rounded-full border border-[var(--df-border-strong)] bg-[var(--df-bg-surface)] text-[var(--df-ink-primary)] hover:border-[var(--df-ink-primary)] flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <HeroDemoVideo />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
