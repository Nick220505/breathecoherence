import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/components/breadcrumbs';
import {
  getCategoryHref,
  getCategoryKey,
} from '@/features/categories/category-link';
import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';
import { routing } from '@/i18n/routing';
import { getOpenGraph, getPageAlternates } from '@/lib/site-metadata';

import { ProductDetails } from './components/product-details';
import { RelatedProducts } from './components/related-products';
import { getLiveProduct } from './live-product';

export async function generateStaticParams() {
  const products = await productService.getActiveCached(routing.defaultLocale);
  return products.map(({ id }) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/store/product/[id]'>): Promise<Metadata> {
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
    openGraph: getOpenGraph(product.imageUrl),
  };
}

export default async function ProductPage({
  params,
}: PageProps<'/[locale]/store/product/[id]'>) {
  const locale = await getLocale();
  const t = await getTranslations('ProductPage');

  const [products, { id }] = await Promise.all([
    productService.getActiveCached(locale),
    params,
  ]);
  const product =
    products.find((savedProduct) => savedProduct.id === id) ??
    (await getLiveProduct(id));

  return (
    <div className="page-container space-y-8 pt-6 pb-16 sm:pt-8 sm:pb-24">
      <Breadcrumbs
        links={[
          { name: t('store'), href: '/store' },
          ...(product.category
            ? [
                {
                  name: product.category.name,
                  href: getCategoryHref(
                    locale,
                    getCategoryKey(product.category),
                  ),
                },
              ]
            : []),
        ]}
        current={product.name}
      />
      <ProductDetails product={product} />
      <Suspense>
        <RelatedProducts product={product} />
      </Suspense>
    </div>
  );
}
