import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';
import { redirect } from '@/i18n/navigation';

import { AutoRefresh } from '../components/auto-refresh';
import { CreateProductButton } from './components/create-product-button';
import { ProductTable } from './components/product-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ProductsPage');

  return { title: t('title') };
}

export default async function ProductsPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('ProductsPage');
  const [products, categories] = await Promise.all([
    productService.getAll(locale),
    categoryService.getAll(locale),
  ]);

  return (
    <Card>
      <AutoRefresh />
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <CardTitle>
            <h1>{t('title')}</h1>
          </CardTitle>
          <CreateProductButton categories={categories} />
        </div>
      </CardHeader>
      <CardContent>
        <ProductTable
          products={products}
          categories={categories}
          canChangeStatus={hasPermission(session?.user.role, {
            product: ['change-status'],
          })}
          canDelete={hasPermission(session?.user.role, {
            product: ['delete'],
          })}
        />
      </CardContent>
    </Card>
  );
}
