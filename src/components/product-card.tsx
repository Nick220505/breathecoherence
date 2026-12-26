import { useLocale, useTranslations } from 'next-intl';

import { ProductImage } from '@/components/product-image';
import { StockStatusBadge } from '@/components/stock-status-badge';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { getStockStatus } from '@/features/products/stock-status';
import type { LocalizedProduct } from '@/features/products/types';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: LocalizedProduct;
  hasLiveStock?: boolean;
  isPreloaded?: boolean;
}

export function ProductCard({
  product,
  hasLiveStock = true,
  isPreloaded = false,
}: Readonly<ProductCardProps>) {
  const t = useTranslations('ProductCard');
  const locale = useLocale();
  const stockStatus = getStockStatus(product);

  return (
    <article className="group relative flex h-full flex-col gap-3">
      <div className="relative">
        <ProductImage
          productId={product.id}
          imageUrl={product.imageUrl}
          isEssence={product.category?.slug === FLOWER_ESSENCE_SLUG}
          sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 300px"
          preload={isPreloaded}
          className={cn(
            'rounded-2xl *:transition-transform *:duration-500 motion-safe:group-hover:*:scale-[1.04]',
            hasLiveStock &&
              stockStatus === 'OUT_OF_STOCK' &&
              'opacity-60 saturate-50',
          )}
        />
        {hasLiveStock && stockStatus !== 'IN_STOCK' && (
          <div className="absolute top-3 left-3">
            <StockStatusBadge
              stock={product.stock}
              minStock={product.minStock}
            />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <h3 className="text-lg leading-snug font-medium">
          <Link
            href={{
              pathname: '/store/product/[id]',
              params: { id: product.id },
            }}
            className="focus-visible:after:ring-ring/50 group-hover:text-brand transition-colors outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-[3px]"
          >
            {product.name}
          </Link>
        </h3>
        <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
          {product.description}
        </p>
        <p className="mt-auto pt-1 font-medium tabular-nums">
          <span className="sr-only">{t('price')} </span>
          {formatMoney(product.priceCents, locale)}
        </p>
      </div>
    </article>
  );
}
