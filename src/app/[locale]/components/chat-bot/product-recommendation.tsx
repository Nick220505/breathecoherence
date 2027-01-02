import { ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { ProductImage } from '@/components/product-image';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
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
    <div className="bg-card relative flex items-center gap-3 rounded-xl border p-2">
      <ProductImage
        productId={product.id}
        imageUrl={product.imageUrl}
        isEssence={product.category?.slug === FLOWER_ESSENCE_SLUG}
        sizes="56px"
        className="size-14 rounded-lg"
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium wrap-break-word">{product.name}</p>
        <p className="text-muted-foreground tabular-nums">
          {formatMoney(product.priceCents, locale)}
        </p>
        {product.stock === 0 && (
          <p className="text-destructive font-medium">{t('outOfStock')}</p>
        )}
      </div>
      <Link
        href={{ pathname: '/store/product/[id]', params: { id: product.id } }}
        aria-label={`${t('viewDetails')}: ${product.name}`}
        className="text-brand focus-visible:after:ring-ring/50 pr-2 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px]"
      >
        <ChevronRight className="size-5" />
      </Link>
    </div>
  );
}
