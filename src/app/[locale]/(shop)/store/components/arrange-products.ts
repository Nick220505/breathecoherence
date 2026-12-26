import type { Locale } from 'next-intl';

import { matchesSearch } from '@/features/products/search';
import type { LocalizedProduct } from '@/features/products/types';

export const PRODUCT_SORTS = [
  'recommended',
  'priceAscending',
  'priceDescending',
  'name',
] as const;

export type ProductSort = (typeof PRODUCT_SORTS)[number];

interface ProductArrangement {
  search: string;
  sort: ProductSort;
  locale: Locale;
}

export function isProductSort(value: string): value is ProductSort {
  return PRODUCT_SORTS.some((sort) => sort === value);
}

export function arrangeProducts(
  products: LocalizedProduct[],
  { search, sort, locale }: ProductArrangement,
): LocalizedProduct[] {
  const matchingProducts = products.filter((product) =>
    matchesSearch(product, search),
  );

  switch (sort) {
    case 'recommended':
      return matchingProducts.toSorted(
        (first, second) =>
          Number(first.stock === 0) - Number(second.stock === 0),
      );
    case 'priceAscending':
      return matchingProducts.toSorted(
        (first, second) => first.priceCents - second.priceCents,
      );
    case 'priceDescending':
      return matchingProducts.toSorted(
        (first, second) => second.priceCents - first.priceCents,
      );
    case 'name':
      return matchingProducts.toSorted((first, second) =>
        first.name.localeCompare(second.name, locale),
      );
  }
}
