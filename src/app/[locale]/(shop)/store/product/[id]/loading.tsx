'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';

import { Spinner } from '@/components/ui/spinner';

export default function ProductLoading() {
  const t = useTranslations('ProductLoading');

  return (
    <motion.div
      className="container mx-auto flex min-h-[50vh] items-center justify-center px-4 py-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <Spinner
        role="status"
        aria-label={t('loading')}
        className="text-primary size-12"
      />
    </motion.div>
  );
}
