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

export function CheckoutEmptyCart() {
  const t = useTranslations('CheckoutEmptyCart');

  return (
    <div className="page-container py-20">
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
          <Link href="/store" className={buttonVariants()}>
            {t('continueShopping')}
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  );
}
