import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { productService } from '@/features/products/service';
import { redirect } from '@/i18n/navigation';

import { CreateProductButton } from './components/create-product-button';
import { ProductTable } from './components/product-table';

export default async function ProductsPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (session?.user?.role !== 'ADMIN' && session?.user?.role !== 'EMPLOYEE') {
    return redirect({ href: '/', locale });
  }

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
        <ProductTable
          products={products}
          canDeleteProducts={session.user.role === 'ADMIN'}
        />
      </CardContent>
    </Card>
  );
}
