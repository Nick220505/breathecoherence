'use client';

import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export function CheckoutEmptyCart() {
  const t = useTranslations('CheckoutEmptyCart');

  return (
    <div className="enter-rise container mx-auto px-4 py-24">
      <div className="mx-auto max-w-md">
        <CartChangesNotice />
      </div>
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <ShoppingBag />
          </EmptyMedia>
          <EmptyTitle>
            <h1>{t('emptyCart')}</h1>
          </EmptyTitle>
          <EmptyDescription>{t('emptyCartMessage')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link
            href="/store"
            className={cn(buttonVariants({ variant: 'brand' }), 'px-8')}
          >
            {t('continueShopping')}
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  );
}
