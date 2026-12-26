import Image from 'next/image';
import { Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { LocalizedProduct } from '@/features/products/types';
import { Link } from '@/i18n/navigation';

import { LivePrice } from './live-price';
import { LivePurchase } from './live-purchase';

interface ProductDetailsProps {
  product: LocalizedProduct;
}

export async function ProductDetails({
  product,
}: Readonly<ProductDetailsProps>) {
  const t = await getTranslations('ProductDetails');

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="enter-from-left">
          <Link
            href="/store"
            className="text-muted-foreground hover:text-foreground mb-8 inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="size-4" />
            {t('backToStore')}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <div className="lg:sticky lg:top-8">
            <div className="group relative aspect-square overflow-hidden rounded-2xl border-2 border-dashed">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  fill
                  className="transform object-cover transition-transform duration-500 group-hover:scale-105"
                  preload
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <div className="text-muted-foreground/50 h-16 w-16">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                      <circle cx="9" cy="9" r="2" />
                      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                    </svg>
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            </div>
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              {product.category && (
                <div className="enter-rise animation-delay-200">
                  <div className="bg-primary/10 text-brand inline-flex items-center rounded-full px-3 py-1 text-sm font-medium">
                    {product.category.name}
                  </div>
                </div>
              )}
              <h1 className="enter-rise animation-delay-300 text-brand-gradient py-1 text-4xl leading-tight font-bold md:text-5xl md:leading-tight">
                {product.name}
              </h1>
              <div className="enter-rise animation-delay-400 space-y-4">
                <Suspense
                  fallback={
                    <>
                      <Skeleton className="h-9 w-28" />
                      <Skeleton className="h-6 w-20" />
                    </>
                  }
                >
                  <LivePrice productId={product.id} />
                </Suspense>
              </div>
            </div>

            <div className="enter-rise animation-delay-500 prose prose-gray dark:prose-invert max-w-none">
              <p className="text-muted-foreground text-lg leading-relaxed">
                {product.description}
              </p>
            </div>

            <div className="enter-rise animation-delay-600 space-y-8">
              <Suspense
                fallback={
                  <>
                    {product.category?.slug === FLOWER_ESSENCE_SLUG && (
                      <Skeleton className="h-28 w-full rounded-xl" />
                    )}
                    <Skeleton className="h-9 w-full" />
                  </>
                }
              >
                <LivePurchase productId={product.id} />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
