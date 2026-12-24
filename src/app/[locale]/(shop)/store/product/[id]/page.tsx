import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { ProductNotFoundError } from '@/features/products/errors';
import { productService } from '@/features/products/service';

import { ProductDetails } from './components/product-details';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductPage({
  params,
}: Readonly<ProductPageProps>) {
  const { id } = await params;
  const locale = await getLocale();

  let product;
  try {
    product = await productService.getActiveById(id, locale);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      notFound();
    }
    throw error;
  }

  return <ProductDetails product={product} />;
}
