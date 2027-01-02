import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { Spinner } from '@/components/ui/spinner';

import { CheckoutSuccess } from './components/checkout-success';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CheckoutSuccessPage');

  return { title: t('title'), robots: { index: false } };
}

export default async function CheckoutSuccessPage() {
  const t = await getTranslations('CheckoutSuccessPage');

  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="text-muted-foreground flex min-h-[60vh] items-center justify-center gap-2"
        >
          <Spinner className="size-5" />
          {t('loading')}
        </div>
      }
    >
      <CheckoutSuccess />
    </Suspense>
  );
}
