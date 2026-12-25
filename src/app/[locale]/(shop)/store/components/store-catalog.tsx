import { getLocale } from 'next-intl/server';

import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';

import { StoreContent } from './store-content';
import { StoreHeader } from './store-header';

export interface StoreSearchParams {
  category?: string;
  categoria?: string;
}

interface StoreCatalogProps {
  searchParams?: Promise<StoreSearchParams>;
}

export async function StoreCatalog({
  searchParams,
}: Readonly<StoreCatalogProps>) {
  const locale = await getLocale();

  const [categories, products, query] = await Promise.all([
    categoryService.getAllCached(locale),
    productService.getActive(locale),
    searchParams,
  ]);
  const categoryQueryParam = query?.category ?? query?.categoria ?? '';

  const targetCategory = categories.find(({ name, defaultName, slug }) =>
    [name, defaultName, slug].some(
      (categoryKey) =>
        categoryKey?.toLowerCase() === categoryQueryParam.toLowerCase(),
    ),
  );

  const filteredProducts = products.filter((product) =>
    targetCategory ? product.categoryId === targetCategory.id : true,
  );

  return (
    <>
      <StoreHeader category={targetCategory} />
      <StoreContent
        products={filteredProducts}
        category={targetCategory}
        isLoading={false}
      />
    </>
  );
}
