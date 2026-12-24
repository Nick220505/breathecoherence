import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { productService } from '@/features/products/service';

import { ProductDetails } from './components/product-details';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductPage({
  params,
}: Readonly<ProductPageProps>) {
  const locale = await getLocale();

  const [products, { id }] = await Promise.all([
    productService.getActive(locale),
    params,
  ]);
  const product = products.find((activeProduct) => activeProduct.id === id);
  if (!product) notFound();

  return <ProductDetails product={product} />;
}
