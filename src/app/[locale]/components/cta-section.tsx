'use client';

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

export function CTASection() {
  const t = useTranslations('CTASection');

  return (
    <section className="from-background/80 to-background bg-linear-to-b py-24">
      <div className="container mx-auto px-4 text-center">
        <motion.div
          className="mx-auto max-w-3xl space-y-8"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-brand-gradient text-3xl font-bold md:text-4xl">
            {t('title')}
          </h2>
          <p className="text-xl leading-relaxed text-gray-600 dark:text-gray-300">
            {t('description')}
          </p>
          <div className="via-brand-500/20 mx-auto h-px w-full max-w-xs bg-linear-to-r from-transparent to-transparent" />
          <motion.div
            className="flex justify-center gap-4 pt-4"
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true }}
          >
            <motion.div variants={fadeInUp}>
              <Button
                variant="brand"
                size="lg"
                className="dark:from-brand-500 dark:to-brand-accent-500 dark:hover:from-brand-600 dark:hover:to-brand-accent-600 h-auto transform px-8 py-6 text-lg shadow-lg transition-transform duration-300 hover:scale-105"
                asChild
              >
                <Link href="/store">{t('shop')}</Link>
              </Button>
            </motion.div>
            <motion.div variants={fadeInUp}>
              <Button
                variant="outline"
                size="lg"
                className="border-brand-500/20 hover:bg-brand-500/10 h-auto transform px-8 py-6 text-lg transition-transform duration-300 hover:scale-105"
                asChild
              >
                <Link href="/login">{t('signin')}</Link>
              </Button>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
