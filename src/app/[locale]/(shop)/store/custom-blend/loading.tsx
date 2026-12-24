import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

export default async function CustomBlendLoading() {
  const t = await getTranslations('CustomBlendLoading');

  return (
    <div className="container mx-auto flex min-h-[50vh] items-center justify-center px-4 py-8">
      <Spinner
        role="status"
        aria-label={t('loading')}
        className="text-primary size-12"
      />
    </div>
  );
}
