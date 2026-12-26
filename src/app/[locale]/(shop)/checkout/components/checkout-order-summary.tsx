'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { CheckoutTotals } from '@/features/checkout/types';
import {
  getCartLineId,
  getEssenceNames,
  getLineBase,
} from '@/features/products/cart-lines';
import { useCart } from '@/features/products/use-cart';
import { formatMoney } from '@/lib/money';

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
  const { subtotalCents, taxCents, totalCents } = totals;
  const pendingTaxText = isCalculatingTax
    ? t('calculatingTax')
    : t('taxPending');

  return (
    <Card className="bg-card/50 sticky top-24 p-6 shadow-lg backdrop-blur-lg">
      <h2 className="mb-4 text-xl font-semibold">{t('orderSummary')}</h2>
      <div className="space-y-4">
        {cartItems.map((item) => (
          <div key={getCartLineId(item)} className="flex gap-4">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 border-dashed">
              {item.imageUrl ? (
                <Image
                  fill
                  sizes="64px"
                  alt={item.name}
                  src={item.imageUrl}
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <div className="text-muted-foreground/50 h-6 w-6">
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
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="leading-tight font-medium">
                <OrderItemName
                  item={{
                    productName: item.name,
                    essenceNames: getEssenceNames(item),
                    base: getLineBase(item),
                  }}
                />
              </h3>
              <p className="text-muted-foreground mt-1 text-sm">
                x{item.quantity}
              </p>
              <p className="mt-1 text-sm font-medium">
                {formatMoney(item.priceCents * item.quantity, locale)}
              </p>
            </div>
          </div>
        ))}

        <Separator />

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>{t('subtotal')}</span>
            <span>{formatMoney(subtotalCents, locale)}</span>
          </div>
          <div className="flex justify-between gap-4 text-sm">
            <span>{t('tax')}</span>
            <span aria-live="polite" className="text-right">
              {taxCents === null
                ? pendingTaxText
                : formatMoney(taxCents, locale)}
            </span>
          </div>
          <div className="flex justify-between text-lg font-bold">
            <span>{taxCents === null ? t('totalBeforeTax') : t('total')}</span>
            <span>{formatMoney(totalCents, locale)}</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
