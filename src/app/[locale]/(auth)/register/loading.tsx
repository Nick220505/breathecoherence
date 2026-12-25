'use client';

import { useTranslations } from 'next-intl';

import { Spinner } from '@/components/ui/spinner';

import { AuthCard } from '../components/auth-card';

export default function RegisterLoading() {
  const t = useTranslations('RegisterLoading');

  return (
    <AuthCard>
      <div className="flex flex-col items-center justify-center space-y-6 py-2">
        <Spinner className="text-brand-600 dark:text-brand-400 size-12" />
        <p className="text-center text-gray-600 dark:text-gray-400">
          {t('loading')}...
        </p>
      </div>
    </AuthCard>
  );
}
