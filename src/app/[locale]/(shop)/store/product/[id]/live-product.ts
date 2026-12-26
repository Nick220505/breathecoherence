import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

export async function getLiveProduct(id: string): Promise<LocalizedProduct> {
  const locale = await getLocale();
  const products = await productService.getActive(locale);
  const product = products.find((activeProduct) => activeProduct.id === id);
  if (!product) notFound();
  return product;
}
