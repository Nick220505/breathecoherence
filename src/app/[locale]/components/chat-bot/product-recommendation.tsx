import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { RecommendedProduct } from '@/features/chat/types';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

interface ProductRecommendationProps {
  product: RecommendedProduct;
}

export function ProductRecommendation({ product }: ProductRecommendationProps) {
  const t = useTranslations('ProductRecommendation');
  const locale = useLocale();

  return (
    <div
      key={product.id}
      className="bg-background/50 hover:bg-background/80 flex items-center justify-between gap-3 rounded-lg border border-purple-500/20 p-3 transition-colors"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Image
          src={
            product.category?.defaultName === 'Sacred Geometry'
              ? '/products/sacred-geometry.svg'
              : '/products/flower-essence.svg'
          }
          alt={product.name}
          width={50}
          height={50}
          className="shrink-0 rounded-md"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium wrap-break-word">{product.name}</p>
          {product.category && (
            <p className="text-muted-foreground text-xs">
              {product.category.name}
            </p>
          )}
          <p className="text-muted-foreground text-xs">
            {formatMoney(product.priceCents, locale)}
          </p>
          {product.stock === 0 && (
            <p className="text-destructive text-xs font-medium">
              {t('outOfStock')}
            </p>
          )}
        </div>
      </div>
      <Button
        asChild
        size="sm"
        variant="outline"
        className="h-auto w-18 shrink-0 border-purple-500/30 px-2 py-2 text-center text-xs leading-tight whitespace-normal hover:bg-purple-500/10"
      >
        <Link
          href={{ pathname: '/store/product/[id]', params: { id: product.id } }}
        >
          {t('viewDetails')}
        </Link>
      </Button>
    </div>
  );
}
