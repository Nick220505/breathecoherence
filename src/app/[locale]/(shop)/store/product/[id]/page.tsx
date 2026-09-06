import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { ProductDetails } from './components/product-details';
import { productService } from '@/features/products/service';
import { ProductNotFoundError } from '@/features/products/errors';
import type { Locale } from '@/i18n/routing';

export default async function ProductPage({
  params,
}: Readonly<{
  params: Promise<{ id: string }>;
}>) {
  const { id } = await params;
  const locale = (await getLocale()) as Locale;

  let product;
  try {
    product = await productService.getById(id, locale);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      notFound();
    }
    throw error;
  }

  return <ProductDetails product={product} />;
}
