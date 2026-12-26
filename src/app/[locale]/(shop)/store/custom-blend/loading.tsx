import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

export default async function CustomBlendLoading() {
  const t = await getTranslations('CustomBlendLoading');

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner
        role="status"
        aria-label={t('loading')}
        className="text-brand size-12"
      />
    </div>
  );
}
