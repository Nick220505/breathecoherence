'use client';

import Image from 'next/image';
import { motion, stagger } from 'motion/react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const staggerContainer = {
  animate: {
    transition: {
      delayChildren: stagger(0.2),
    },
  },
};

export function HeroSection() {
  const t = useTranslations('HeroSection');

  return (
    <section className="from-background via-background/80 to-background relative overflow-hidden bg-linear-to-b py-24">
      <div className="container mx-auto px-4 text-center">
        <motion.div
          className="mb-12 flex justify-center"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <Image
            src="/images/BC-logo-transp-120.png"
            alt="Breathe Coherence"
            width={120}
            height={120}
            className="h-[200px] w-[200px] dark:invert"
            preload
          />
        </motion.div>
        <motion.div
          className="mx-auto max-w-4xl space-y-6"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
        >
          <motion.h1
            className="text-brand-gradient px-4 text-4xl leading-normal font-bold md:text-5xl lg:text-6xl"
            variants={fadeInUp}
          >
            {t('title')}
          </motion.h1>
          <motion.div
            className="bg-brand-gradient mx-auto h-1 w-24 rounded-full"
            variants={fadeInUp}
          />
          <motion.p
            className="mx-auto max-w-2xl px-4 text-xl leading-relaxed text-gray-600 dark:text-gray-300"
            variants={fadeInUp}
          >
            {t('subtitle')}
          </motion.p>
          <motion.div className="pt-8" variants={fadeInUp}>
            <Button
              variant="brand"
              size="lg"
              className="dark:from-brand-500 dark:to-brand-accent-500 dark:hover:from-brand-600 dark:hover:to-brand-accent-600 h-auto transform px-8 py-6 text-lg shadow-lg transition-transform duration-300 hover:scale-105"
              asChild
            >
              <Link href="/store">{t('cta')}</Link>
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
