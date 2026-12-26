import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { ProductImage } from '@/components/product-image';
import { Skeleton } from '@/components/ui/skeleton';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { LocalizedProduct } from '@/features/products/types';
import { Link } from '@/i18n/navigation';

import { LivePrice } from './live-price';
import { LivePurchase } from './live-purchase';

const LINK_CLASS_NAME =
  'text-brand font-medium underline underline-offset-4 hover:no-underline';

interface ProductDetailsProps {
  product: LocalizedProduct;
}

export async function ProductDetails({
  product,
}: Readonly<ProductDetailsProps>) {
  const t = await getTranslations('ProductDetails');
  const isFlowerEssence = product.category?.slug === FLOWER_ESSENCE_SLUG;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <ProductImage
          productId={product.id}
          imageUrl={product.imageUrl}
          isEssence={isFlowerEssence}
          alt={product.name}
          sizes="(max-width: 1024px) 100vw, 640px"
          preload
          className="rounded-3xl max-lg:mx-auto max-lg:max-h-[60vh] max-lg:max-w-[60vh]"
        />
        {!product.imageUrl && (
          <p className="text-muted-foreground mt-3 text-center text-sm">
            {t('illustration')}
          </p>
        )}
      </div>

      <div className="space-y-7 lg:py-4">
        <div className="space-y-3">
          <h1 className="text-4xl leading-tight font-medium sm:text-5xl">
            {product.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Suspense fallback={<Skeleton className="h-8 w-44" />}>
              <LivePrice productId={product.id} />
            </Suspense>
          </div>
        </div>

        <p className="text-muted-foreground max-w-prose text-lg leading-relaxed text-pretty">
          {product.description}
        </p>

        <Suspense
          fallback={
            <Skeleton
              className={isFlowerEssence ? 'h-52 w-full' : 'h-20 w-full'}
            />
          }
        >
          <LivePurchase productId={product.id} />
        </Suspense>

        {isFlowerEssence && (
          <ul className="text-muted-foreground space-y-2 border-t pt-6 text-sm">
            <li>
              {t.rich('learnMore', {
                link: (chunks) => (
                  <Link
                    href="/store/flower-essences"
                    className={LINK_CLASS_NAME}
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </li>
            <li>
              {t.rich('createBlend', {
                link: (chunks) => (
                  <Link href="/store/custom-blend" className={LINK_CLASS_NAME}>
                    {chunks}
                  </Link>
                ),
              })}
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
