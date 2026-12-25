'use client';

import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CartChangesNotice } from '@/components/cart-changes-notice';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Link } from '@/i18n/navigation';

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
          <Button variant="brand" className="px-8" asChild>
            <Link href="/store">{t('continueShopping')}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
