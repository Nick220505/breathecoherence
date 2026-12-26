import { getLocale, getTranslations } from 'next-intl/server';

import { ProductCard } from '@/components/product-card';
import { buttonVariants } from '@/components/ui/button';
import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';
import { productService } from '@/features/products/service';
import { Link } from '@/i18n/navigation';

const PRODUCTS_PER_CATEGORY = 2;

export async function FeaturedProducts() {
  const locale = await getLocale();
  const t = await getTranslations('FeaturedProducts');
  const products = await productService.getActiveCached(locale);

  const featuredProducts = [SACRED_GEOMETRY_SLUG, FLOWER_ESSENCE_SLUG].flatMap(
    (slug) =>
      products
        .filter((product) => product.category?.slug === slug)
        .slice(0, PRODUCTS_PER_CATEGORY),
  );

  if (featuredProducts.length === 0) return null;

  return (
    <section className="page-container pb-16 sm:pb-24">
      <div className="mb-8 flex items-end justify-between gap-4">
        <h2 className="text-3xl font-medium sm:text-4xl">{t('title')}</h2>
        <Link href="/store" className={buttonVariants({ variant: 'outline' })}>
          {t('viewAll')}
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-6">
        {featuredProducts.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} hasLiveStock={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}
