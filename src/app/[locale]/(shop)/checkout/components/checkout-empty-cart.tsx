'use client';

import { ShoppingBag } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export function CheckoutEmptyCart() {
  const t = useTranslations('CheckoutEmptyCart');

  return (
    <div className="container mx-auto px-4 py-24 text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-md space-y-8"
      >
        <CartChangesNotice />
        <ShoppingBag className="text-muted-foreground/50 mx-auto h-12 w-12" />
        <h1 className="text-3xl font-bold">{t('emptyCart')}</h1>
        <p className="text-muted-foreground mb-6">{t('emptyCartMessage')}</p>
        <Link href="/store" className="inline-block">
          <Button className="bg-linear-to-r from-purple-600 to-blue-600 px-8 hover:from-purple-700 hover:to-blue-700">
            {t('continueShopping')}
          </Button>
        </Link>
      </motion.div>
    </div>
  );
}
