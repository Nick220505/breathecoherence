import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { Checkout } from './components/checkout';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CheckoutPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
  };
}

export default function CheckoutPage() {
  return <Checkout />;
}
