import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { CreateProductButton } from './components/create-product-button';
import { ProductTable } from './components/product-table';
import { productService } from '@/features/products/service';
import type { Locale } from '@/i18n/routing';

export default async function ProductsPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations('ProductsPage');
  const products = await productService.getAll(locale);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{t('title')}</CardTitle>
          <CreateProductButton />
        </div>
      </CardHeader>
      <CardContent>
        <ProductTable products={products} />
      </CardContent>
    </Card>
  );
}
