import { Package } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { productService } from '@/features/products/service';

export async function ProductsCard() {
  const t = await getTranslations('ProductsCard');
  const productCount = await productService.getCount();

  return (
    <div className="bg-card flex items-center justify-center gap-6 rounded-lg border p-6 shadow-sm transition-all hover:shadow-md max-[475px]:flex-col max-[475px]:gap-3">
      <div className="bg-brand-accent-100 dark:bg-brand-accent-900/20 flex h-12 w-12 items-center justify-center rounded-full">
        <Package className="text-brand-accent-600 dark:text-brand-accent-400 h-6 w-6" />
      </div>
      <div className="text-center">
        <div className="text-3xl font-bold">{productCount}</div>
        <div className="text-muted-foreground text-sm font-medium">
          {t('productsLabel')}
        </div>
      </div>
    </div>
  );
}
