import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PayPalProvider } from '@/components/providers/paypal-provider';
import { PAYPAL_ENVIRONMENT } from '@/lib/paypal/environment';

import { Checkout } from './components/checkout';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CheckoutPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
    robots: { index: false },
  };
}

export default function CheckoutPage() {
  return (
    <PayPalProvider environment={PAYPAL_ENVIRONMENT}>
      <Checkout />
    </PayPalProvider>
  );
}
