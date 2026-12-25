import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';
import { getOpenGraph, getPageAlternates } from '@/lib/site-metadata';

import { ProductDetails } from './components/product-details';
import { ProductStructuredData } from './components/product-structured-data';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: Readonly<ProductPageProps>): Promise<Metadata> {
  const locale = await getLocale();

  const [products, { id }] = await Promise.all([
    productService.getActiveCached(locale),
    params,
  ]);
  const isRequested = (product: LocalizedProduct) => product.id === id;
  const product =
    products.find(isRequested) ??
    (await productService.getActive(locale)).find(isRequested);
  if (!product) return {};

  return {
    title: product.name,
    description: product.description,
    alternates: getPageAlternates(locale, () => ({
      pathname: '/store/product/[id]',
      params: { id },
    })),
    openGraph: getOpenGraph(product.imageUrl ?? undefined),
  };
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

  return (
    <>
      <ProductStructuredData product={product} locale={locale} />
      <ProductDetails product={product} />
    </>
  );
}
