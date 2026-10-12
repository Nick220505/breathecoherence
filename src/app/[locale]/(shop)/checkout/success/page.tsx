import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { CheckoutSuccess } from './components/checkout-success';

export default async function CheckoutSuccessPage() {
  const t = await getTranslations('CheckoutSuccessPage');

  return (
    <Suspense fallback={<div>{t('loading')}</div>}>
      <CheckoutSuccess />
    </Suspense>
  );
}
