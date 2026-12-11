import React, { Suspense, lazy, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Play } from 'lucide-react';
import { Button, Container, Eyebrow } from '@/components/ui';
import { HeroDemoVideo } from '@/components/media/HeroDemoVideo';
import { motionTokens } from '@/design-system/tokens';

const DemoVideoModal = lazy(() =>
  import('@/components/media/DemoVideoModal').then((m) => ({ default: m.DemoVideoModal }))
);

export const HeroSection: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <section id="product" className="pt-12 pb-20 sm:pt-16 sm:pb-28 border-b border-[var(--df-border-subtle)]">
      <Container width="default">
        {/* Editorial Asymmetric Hero Opening */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: motionTokens.duration.slow, ease: motionTokens.ease.editorial }}
            className="lg:col-span-8"
          >
            <Eyebrow tone="accent" className="mb-5">
              Hotel & Restaurant QR Food Ordering
            </Eyebrow>
            <h1 className="df-type-hero text-[var(--df-ink-primary)]">
              Every table. Every order. One{' '}
              <span className="df-serif-accent text-[var(--df-accent)]">seamless</span> experience.
            </h1>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: motionTokens.duration.slow,
              delay: 0.08,
              ease: motionTokens.ease.editorial,
            }}
            className="lg:col-span-4 lg:pb-1"
          >
            <p className="df-type-body text-[var(--df-ink-secondary)]">
              Bring your restaurant operations and guest ordering together with a smarter QR-powered
              food ordering platform.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button variant="accent" size="lg" href="#book-demo">
                Book a Demo <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="lg" onClick={() => setModalOpen(true)}>
                <Play className="h-3.5 w-3.5 fill-current" /> Watch Film
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Prominent Cinematic Product Demonstration Video */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: motionTokens.duration.slow,
            delay: 0.16,
            ease: motionTokens.ease.editorial,
          }}
          className="mt-12 sm:mt-16"
        >
          <HeroDemoVideo />
        </motion.div>
      </Container>

      {modalOpen && (
        <Suspense fallback={null}>
          <DemoVideoModal open={modalOpen} onClose={() => setModalOpen(false)} />
        </Suspense>
      )}
    </section>
  );
};
