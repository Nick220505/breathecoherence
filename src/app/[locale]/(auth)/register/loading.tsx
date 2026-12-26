import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

import { AuthCard } from '../components/auth-card';

export default async function RegisterLoading() {
  const t = await getTranslations('RegisterLoading');

  return (
    <AuthCard>
      <div className="flex flex-col items-center justify-center space-y-6 py-2">
        <Spinner className="text-brand-600 dark:text-brand-400 size-12" />
        <p className="text-muted-foreground text-center">{t('loading')}</p>
      </div>
    </AuthCard>
  );
}
