import { Suspense } from 'react';
import { getLocale } from 'next-intl/server';

import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';

import { StoreContent } from './components/store-content';
import { StoreHeader } from './components/store-header';
import type { Category } from '@/features/categories/schema';
import type { ProductWithCategory } from '@/features/products/validators';
import type { Locale } from '@/i18n/routing';

interface PageProps {
  searchParams?: Promise<{
    category?: string;
    categoria?: string;
    type?: string;
  }>;
}

export default async function StorePage(props: Readonly<PageProps>) {
  const locale = (await getLocale()) as Locale;
  const searchParams = await props.searchParams;
  const categoryQueryParam =
    searchParams?.category ?? searchParams?.categoria ?? '';

  const [categories, products] = await Promise.all([
    categoryService.getAll(locale),
    productService.getAll(locale),
  ]);

  const targetCategory = categories.find(
    (c: Category) => c.name.toLowerCase() === categoryQueryParam.toLowerCase(),
  );

  const filteredProducts = products.filter((product: ProductWithCategory) =>
    targetCategory ? product.categoryId === targetCategory.id : true,
  );

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="space-y-12">
          <StoreHeader category={targetCategory} />

          <Suspense
            fallback={
              <div className="flex min-h-[50vh] items-center justify-center">
                <div className="h-20 w-20 animate-spin rounded-full border-4 border-purple-500/30 border-t-purple-600" />
              </div>
            }
          >
            <StoreContent
              products={filteredProducts}
              category={categoryQueryParam}
              isLoading={false}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
