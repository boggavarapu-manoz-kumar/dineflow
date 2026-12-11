import React from 'react';
import { motion } from 'framer-motion';
import { motionTokens } from '@/design-system/tokens';

export interface MotionRevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Restrained section-level reveal. Triggers once with subtle 16px vertical travel
 * so content never delays reading. Respects root <MotionConfig reducedMotion="user">.
 */
export const MotionReveal: React.FC<MotionRevealProps> = ({
  children,
  delay = 0,
  className,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.14 }}
    transition={{
      duration: motionTokens.duration.slow,
      delay,
      ease: motionTokens.ease.editorial,
    }}
    className={className}
  >
    {children}
  </motion.div>
);
