import { getLocale, getTranslations } from 'next-intl/server';

import { ProductCard } from '@/components/product-card';
import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

const RELATED_PRODUCT_COUNT = 4;

interface RelatedProductsProps {
  product: LocalizedProduct;
}

export async function RelatedProducts({
  product,
}: Readonly<RelatedProductsProps>) {
  const locale = await getLocale();
  const t = await getTranslations('RelatedProducts');
  const products = await productService.getActive(locale);
  const relatedProducts = products
    .filter(
      ({ id, categoryId, stock }) =>
        id !== product.id && categoryId === product.categoryId && stock > 0,
    )
    .slice(0, RELATED_PRODUCT_COUNT);

  if (relatedProducts.length === 0) return null;

  return (
    <section className="space-y-6 border-t pt-12">
      <h2 className="text-2xl font-medium sm:text-3xl">{t('title')}</h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
        {relatedProducts.map((relatedProduct) => (
          <li key={relatedProduct.id}>
            <ProductCard product={relatedProduct} />
          </li>
        ))}
      </ul>
    </section>
  );
}
