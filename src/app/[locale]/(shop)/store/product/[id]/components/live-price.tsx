import { getLocale } from 'next-intl/server';

import { StockStatusBadge } from '@/components/stock-status-badge';
import { formatMoney } from '@/lib/money';

import { getLiveProduct } from '../live-product';
import { ProductStructuredData } from './product-structured-data';

interface LivePriceProps {
  productId: string;
}

export async function LivePrice({ productId }: Readonly<LivePriceProps>) {
  const locale = await getLocale();
  const product = await getLiveProduct(productId);

  return (
    <>
      <ProductStructuredData product={product} locale={locale} />
      <p className="text-brand text-3xl font-bold">
        {formatMoney(product.priceCents, locale)}
      </p>
      <div>
        <StockStatusBadge stock={product.stock} minStock={product.minStock} />
      </div>
    </>
  );
}
