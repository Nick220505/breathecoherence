'use client';

import { useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { getCartLineId } from '@/features/products/cart-lines';
import { subscribeToCartPanel } from '@/features/products/cart-panel';
import { useCart } from '@/features/products/use-cart';
import { useRouter } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

import { CartLine } from './cart-line';

export function CartButton() {
  const router = useRouter();
  const t = useTranslations('CartButton');
  const locale = useLocale();
  const { cart, total, totalItems, refreshCart } = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    void refreshCart(locale);
  }, [refreshCart, locale]);

  useEffect(() => subscribeToCartPanel(() => setIsCartOpen(true)), []);

  const leaveTo = (href: '/checkout' | '/store') => {
    setIsCartOpen(false);
    router.push(href);
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={t('open', { count: totalItems })}
          />
        }
      >
        <ShoppingBag className="size-5" />
        {totalItems > 0 && (
          <span
            key={totalItems}
            className="bg-primary text-primary-foreground motion-safe:animate-in motion-safe:zoom-in-50 absolute top-0 right-0 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[0.6875rem] leading-none font-semibold tabular-nums"
          >
            {totalItems}
          </span>
        )}
      </SheetTrigger>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{t('title')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          <CartChangesNotice className="mt-5" />
          {cart.length === 0 ? (
            <Empty className="h-full">
              <EmptyHeader>
                <EmptyMedia>
                  <ShoppingBag />
                </EmptyMedia>
                <EmptyTitle>{t('empty')}</EmptyTitle>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={() => leaveTo('/store')}>{t('browse')}</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ul className="divide-y">
              {cart.map((item) => (
                <CartLine key={getCartLineId(item)} item={item} />
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="bg-muted/60 space-y-4 border-t p-5">
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-medium">{t('subtotal')}</span>
                <span className="font-heading text-2xl font-medium tabular-nums">
                  {formatMoney(total, locale)}
                </span>
              </div>
              <p className="text-muted-foreground text-sm">
                {t('taxAtCheckout')}
              </p>
            </div>
            <Button
              size="lg"
              onClick={() => leaveTo('/checkout')}
              className="w-full"
            >
              {t('checkout')}
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
