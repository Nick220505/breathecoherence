'use client';

import { ShoppingCart } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useLocale, useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { useCart } from '@/components/providers/cart-provider';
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
import { useRouter } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

import { CartLine } from './cart-line';

export function CartButton() {
  const router = useRouter();
  const t = useTranslations('CartButton');
  const locale = useLocale();
  const { cart, isCartOpen, setIsCartOpen, getTotalPrice, getTotalItems } =
    useCart();

  const totalItems = getTotalItems();

  const handleCheckout = () => {
    setIsCartOpen(false);
    router.push('/checkout');
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="bg-background/50 hover:bg-background/80 relative duration-300 motion-safe:hover:scale-110 motion-safe:active:scale-90"
          aria-label={t('open', { count: totalItems })}
        >
          <span className="bg-primary text-primary-foreground motion-safe:animate-in motion-safe:zoom-in-0 absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full text-xs">
            {totalItems}
          </span>
          <ShoppingCart className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="bg-background/95 fixed top-0 right-0 flex h-full w-full flex-col border-l backdrop-blur-lg sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-brand-gradient text-2xl font-bold">
            {t('title')}
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            {t('description')}
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
          <div className="flex-1 space-y-4 overflow-y-auto">
            <CartChangesNotice />
            {cart.length === 0 ? (
              <Empty className="enter-zoom h-full">
                <EmptyHeader>
                  <EmptyMedia>
                    <ShoppingCart />
                  </EmptyMedia>
                  <EmptyTitle>{t('empty')}</EmptyTitle>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsCartOpen(false);
                      router.push('/store');
                    }}
                  >
                    {t('browse')}
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <div>
                <AnimatePresence initial={false}>
                  {cart.map((item) => (
                    <m.div
                      key={getCartLineId(item)}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="pb-4">
                        <CartLine item={item} />
                      </div>
                    </m.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div className="enter-rise mt-4 space-y-4 border-t pt-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-medium">{t('subtotal')}</span>
                  <span className="text-lg font-bold">
                    {formatMoney(getTotalPrice(), locale)}
                  </span>
                </div>
                <p className="text-muted-foreground text-sm">
                  {t('taxAtCheckout')}
                </p>
              </div>
              <Button
                variant="brand"
                onClick={handleCheckout}
                className="w-full transform shadow-lg transition-all duration-300 hover:scale-[1.02] hover:shadow-xl"
              >
                {t('checkout')}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
