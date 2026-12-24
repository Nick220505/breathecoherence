import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { productService } from '@/features/products/service';
import { getPageAlternates } from '@/lib/site-metadata';

import { CustomBlendForm } from './components/custom-blend-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('CustomBlendPage');

  return {
    title: t('title'),
    description: t('description'),
    alternates: getPageAlternates(locale, () => '/store/custom-blend'),
  };
}

export default async function CustomBlendPage() {
  const locale = await getLocale();

  const flowerEssences = await productService.getByCategory(
    FLOWER_ESSENCE_SLUG,
    locale,
  );

  return <CustomBlendForm flowerEssences={flowerEssences} />;
}
