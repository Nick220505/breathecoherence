import { getLocale } from 'next-intl/server';

import { productService } from '@/features/products/service';
import type { Locale } from '@/i18n/routing';

import { CustomBlendForm } from './components/custom-blend-form';

export default async function CustomBlendPage() {
  const locale = (await getLocale()) as Locale;

  const flowerEssences = await productService.getByCategory(
    'Flower Essence',
    locale,
  );

  return <CustomBlendForm flowerEssences={flowerEssences} />;
}
