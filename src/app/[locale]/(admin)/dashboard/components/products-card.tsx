import { Package } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { productService } from '@/features/products/service';

import { StatCard } from './stat-card';

export async function ProductsCard() {
  const t = await getTranslations('ProductsCard');
  const productCount = await productService.getCount();

  return (
    <StatCard label={t('productsLabel')} value={productCount} icon={Package} />
  );
}
