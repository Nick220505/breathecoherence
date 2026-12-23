import { getLocale } from 'next-intl/server';

import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { productService } from '@/features/products/service';

import { CustomBlendForm } from './components/custom-blend-form';

export const dynamic = 'force-dynamic';

export default async function CustomBlendPage() {
  const locale = await getLocale();

  const flowerEssences = await productService.getByCategory(
    FLOWER_ESSENCE_SLUG,
    locale,
  );

  return <CustomBlendForm flowerEssences={flowerEssences} />;
}
