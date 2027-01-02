import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

export async function VerificationLoading() {
  const t = await getTranslations('VerificationLoading');

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center">
      <Spinner
        role="status"
        aria-label={t('loading')}
        className="text-brand size-12"
      />
    </div>
  );
}
