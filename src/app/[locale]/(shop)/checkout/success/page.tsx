import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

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
          <Loader2 className="h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      }
    >
      <CheckoutSuccess />
    </Suspense>
  );
}
