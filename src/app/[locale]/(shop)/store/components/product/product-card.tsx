'use client';

import Image from 'next/image';
import { Package } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { StockStatusBadge } from '@/components/stock-status-badge';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';
import { getProductImage } from '@/features/products/product-image';
import type { LocalizedProduct } from '@/features/products/types';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

const EAGER_IMAGE_COUNT = 3;

interface ProductCardProps {
  product: LocalizedProduct;
  index: number;
}

export function ProductCard({ product, index }: Readonly<ProductCardProps>) {
  const t = useTranslations('ProductCard');
  const locale = useLocale();
  const isOutOfStock = product.stock === 0;

  return (
    <Link
      href={{ pathname: '/store/product/[id]', params: { id: product.id } }}
    >
      <Card
        className="group border-brand-500/10 transform cursor-pointer overflow-hidden bg-white/5 shadow-lg backdrop-blur-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-white/5"
        style={{ animationDelay: `${index * 100}ms` }}
      >
        <CardHeader className="border-brand-500/10 border-b">
          <CardTitle className="text-brand-gradient flex items-center gap-3 text-lg md:text-xl">
            {product.category?.slug === SACRED_GEOMETRY_SLUG && (
              <span
                aria-hidden="true"
                className="animate-spin-slow text-brand-600 dark:text-brand-400 inline-block text-2xl md:text-3xl"
              >
                ⬡
              </span>
            )}
            {product.category?.slug === FLOWER_ESSENCE_SLUG && (
              <span
                aria-hidden="true"
                className="inline-block text-2xl text-pink-500 md:text-3xl dark:text-pink-400"
              >
                🌸
              </span>
            )}
            {!product.category?.slug && (
              <Package
                aria-hidden="true"
                className="text-brand-600 dark:text-brand-400 h-6 w-6 shrink-0 md:h-7 md:w-7"
              />
            )}
            {product.name}
          </CardTitle>
          <CardDescription className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
            <span>{product.category?.name}</span>
            <StockStatusBadge
              stock={product.stock}
              minStock={product.minStock}
            />
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative overflow-hidden rounded-lg transition-shadow duration-300 group-hover:shadow-2xl">
            <Image
              src={getProductImage(product)}
              alt={product.name}
              width={400}
              height={400}
              className={cn(
                'aspect-square w-full transform rounded-lg object-cover transition-transform duration-300 group-hover:scale-105',
                isOutOfStock && 'opacity-60 grayscale',
              )}
              loading={index < EAGER_IMAGE_COUNT ? 'eager' : 'lazy'}
              sizes="(max-width: 768px) 100vw, 400px"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          </div>
          <div className="space-y-3">
            <p className="line-clamp-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              {product.description}
            </p>
          </div>
        </CardContent>
        <CardFooter className="xs:flex-row border-brand-500/10 flex flex-col items-center justify-between gap-3 border-t pt-4">
          <span className="text-brand-gradient text-2xl font-bold">
            {formatMoney(product.priceCents, locale)}
          </span>
          <span
            className={cn(
              buttonVariants({
                variant: isOutOfStock ? 'default' : 'brand',
                size: 'lg',
              }),
              'shadow-lg transition-all duration-300',
              isOutOfStock
                ? 'bg-gray-300 text-gray-500 opacity-50 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-400'
                : 'group-hover:shadow-xl',
            )}
          >
            {t('viewDetails')}
          </span>
        </CardFooter>
      </Card>
    </Link>
  );
}
