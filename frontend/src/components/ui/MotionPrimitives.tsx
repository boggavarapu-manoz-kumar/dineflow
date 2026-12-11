import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '@/lib/utils';

export const STUDIO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const Reveal: React.FC<{
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}> = ({ children, delay = 0, y = 24, className }) => (
  <motion.div
    initial={{ opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.12 }}
    transition={{ duration: 0.55, delay, ease: STUDIO_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerGrid: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <motion.div
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.1 }}
    variants={{
      hidden: {},
      visible: {
        transition: {
          staggerChildren: 0.08,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 22, scale: 0.98 },
      visible: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.5, ease: STUDIO_EASE },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const TactileCard: React.FC<HTMLMotionProps<'div'>> = ({ className, children, ...props }) => (
  <motion.div
    whileHover={{ y: -5, transition: { type: 'spring', stiffness: 420, damping: 24 } }}
    whileTap={{ scale: 0.99 }}
    className={cn(
      'rounded-[28px] border border-[#EAE6DC] bg-white shadow-[0_2px_12px_rgba(20,21,24,0.04)] transition-shadow hover:shadow-[0_16px_40px_rgba(20,21,24,0.09)]',
      className
    )}
    {...props}
  >
    {children}
  </motion.div>
);

export const FloatingBadge: React.FC<{
  children: React.ReactNode;
  className?: string;
  duration?: number;
  offset?: number;
}> = ({ children, className, duration = 4.2, offset = 6 }) => (
  <motion.div
    animate={{ y: [0, -offset, 0] }}
    transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
    className={className}
  >
    {children}
  </motion.div>
);

export const KineticMarquee: React.FC<{ items: string[] }> = ({ items }) => {
  const repeated = [...items, ...items];
  return (
    <div className="overflow-hidden bg-[#111214] border-y border-[#23252B] py-4 select-none">
      <motion.div
        className="flex items-center gap-8 whitespace-nowrap w-max"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
      >
        {repeated.map((label, idx) => (
          <div key={`${label}-${idx}`} className="flex items-center gap-8">
            <span className="text-xs sm:text-sm font-bold uppercase tracking-[0.18em] text-[#EAE6DC]">
              {label}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#F5B800]" aria-hidden="true" />
          </div>
        ))}
      </motion.div>
    </div>
  );
};
