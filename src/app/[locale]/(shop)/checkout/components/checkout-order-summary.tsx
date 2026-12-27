'use client';

import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import { ProductImage } from '@/components/product-image';
import type { CheckoutTotals } from '@/features/checkout/types';
import {
  getCartLineId,
  getEssenceNames,
  getLineBase,
} from '@/features/products/cart-lines';
import { useCart } from '@/features/products/use-cart';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

interface CheckoutOrderSummaryProps {
  totals: CheckoutTotals;
  isCalculatingTax: boolean;
}

export function CheckoutOrderSummary({
  totals,
  isCalculatingTax,
}: Readonly<CheckoutOrderSummaryProps>) {
  const t = useTranslations('CheckoutOrderSummary');
  const locale = useLocale();
  const { cart: cartItems = [] } = useCart();
  const detailsId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const { subtotalCents, taxCents, totalCents } = totals;
  const pendingTaxText = isCalculatingTax
    ? t('calculatingTax')
    : t('taxPending');

  return (
    <section className="bg-card rounded-2xl border lg:sticky lg:top-24">
      <h2 className="text-xl font-medium max-lg:hidden lg:px-6 lg:pt-6">
        {t('orderSummary')}
      </h2>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={() => setIsOpen(!isOpen)}
        className="focus-visible:ring-ring/50 flex w-full items-center gap-2 rounded-2xl px-5 py-4 text-left font-medium outline-none focus-visible:ring-[3px] lg:hidden"
      >
        {isOpen ? t('hideOrder') : t('showOrder')}
        <ChevronDown
          className={cn('size-4 transition-transform', isOpen && 'rotate-180')}
        />
        <span className="font-heading ml-auto text-xl tabular-nums">
          {formatMoney(totalCents, locale)}
        </span>
      </button>
      <div
        id={detailsId}
        className={cn('space-y-5 px-5 pb-5 lg:p-6', !isOpen && 'max-lg:hidden')}
      >
        <ul className="space-y-4">
          {cartItems.map((item) => {
            const base = getLineBase(item);

            return (
              <li key={getCartLineId(item)} className="flex gap-4">
                <ProductImage
                  productId={item.id}
                  imageUrl={item.imageUrl}
                  isEssence={base !== null}
                  sizes="64px"
                  className="size-16"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="font-sans leading-snug font-medium">
                    <OrderItemName
                      item={{
                        productName: item.name,
                        essenceNames: getEssenceNames(item),
                        base,
                      }}
                    />
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {t('quantity', { quantity: item.quantity })}
                  </p>
                </div>
                <p className="font-medium tabular-nums">
                  {formatMoney(item.priceCents * item.quantity, locale)}
                </p>
              </li>
            );
          })}
        </ul>

        <dl className="space-y-2 border-t pt-5 text-sm tabular-nums">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t('subtotal')}</dt>
            <dd>{formatMoney(subtotalCents, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t('tax')}</dt>
            <dd aria-live="polite" className="text-right">
              {taxCents === null
                ? pendingTaxText
                : formatMoney(taxCents, locale)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t pt-4 text-base font-medium">
            <dt>{taxCents === null ? t('totalBeforeTax') : t('total')}</dt>
            <dd className="font-heading text-2xl">
              {formatMoney(totalCents, locale)}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
