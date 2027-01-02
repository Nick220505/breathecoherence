import { getLocale } from 'next-intl/server';

import {
  findRequestedCategory,
  type CategorySearchParams,
} from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';

import { StoreContent } from './store-content';
import { StoreHeader } from './store-header';

interface StoreCatalogProps {
  searchParams: Promise<CategorySearchParams>;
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
  const targetCategory = findRequestedCategory(categories, query);

  const filteredProducts = products.filter((product) =>
    targetCategory ? product.categoryId === targetCategory.id : true,
  );

  return (
    <>
      <StoreHeader categories={categories} category={targetCategory} />
      <StoreContent
        key={targetCategory?.id}
        products={filteredProducts}
        category={targetCategory}
      />
    </>
  );
}
