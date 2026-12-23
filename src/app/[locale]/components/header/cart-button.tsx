'use client';

import { ShoppingCart } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { useCart } from '@/components/providers/cart-provider';
import { Button } from '@/components/ui/button';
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

  const handleCheckout = () => {
    setIsCartOpen(false);
    router.push('/checkout');
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetTrigger asChild>
        <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
          <Button
            variant="outline"
            size="icon"
            className="bg-background/50 hover:bg-background/80 relative transition-colors duration-300"
            aria-label={t('open')}
            onClick={() => setIsCartOpen(true)}
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="bg-primary text-primary-foreground absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full text-xs"
            >
              {getTotalItems()}
            </motion.div>
            <ShoppingCart className="h-5 w-5" />
          </Button>
        </motion.div>
      </SheetTrigger>
      <SheetContent className="bg-background/95 fixed top-0 right-0 flex h-full w-full flex-col border-l backdrop-blur-lg sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-2xl font-bold text-transparent">
            {t('title')}
          </SheetTitle>
          <SheetDescription className="text-muted-foreground">
            {t('description')}
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
          <div className="flex-1 space-y-4 overflow-y-auto">
            <CartChangesNotice />
            <LayoutGroup>
              <AnimatePresence mode="popLayout">
                {cart.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex h-full flex-col items-center justify-center space-y-4 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', bounce: 0.5 }}
                    >
                      <ShoppingCart className="text-muted-foreground/50 h-12 w-12" />
                    </motion.div>
                    <p className="text-muted-foreground text-lg">
                      {t('empty')}
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsCartOpen(false);
                        router.push('/store');
                      }}
                      className="mt-4"
                    >
                      {t('browse')}
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div layout className="space-y-4">
                    {cart.map((item) => (
                      <motion.div
                        key={getCartLineId(item)}
                        initial={{ opacity: 0, x: 20, scale: 0.95 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: 20, scale: 0.95 }}
                        layout
                      >
                        <CartLine item={item} />
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </LayoutGroup>
          </div>

          {cart.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 space-y-4 border-t pt-4"
            >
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
                onClick={handleCheckout}
                className="w-full transform bg-linear-to-r from-purple-600 to-blue-600 text-white shadow-lg transition-all duration-300 hover:scale-[1.02] hover:from-purple-700 hover:to-blue-700 hover:shadow-xl"
              >
                {t('checkout')}
              </Button>
            </motion.div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
