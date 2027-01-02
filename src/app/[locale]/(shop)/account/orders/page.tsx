import type { Metadata } from 'next';
import { ChevronRight, Package2 } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { OrderStateBadge } from '@/components/order-state-badge';
import { PageHeader } from '@/components/page-header';
import { PaymentMethodLabel } from '@/components/payment-method-label';
import { buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { authService } from '@/features/auth/service';
import { orderService } from '@/features/orders/service';
import { Link, redirect } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrderHistoryPage');

  return { title: t('title'), description: t('subtitle') };
}

export default async function OrderHistoryPage() {
  const locale = await getLocale();
  const t = await getTranslations('OrderHistoryPage');
  const session = await authService.getSession();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  const orders = await orderService.getAll({ userId: session.user.id });

  if (orders.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Package2 />
          </EmptyMedia>
          <EmptyTitle>
            <h1>{t('noOrdersTitle')}</h1>
          </EmptyTitle>
          <EmptyDescription>{t('noOrdersMessage')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/store" className={buttonVariants()}>
            {t('browseProducts')}
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} description={t('subtitle')} />

      <ul className="space-y-3">
        {orders.map((order) => (
          <li
            key={order.id}
            className="bg-card hover:border-primary/40 relative flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border p-5 transition-colors sm:px-6"
          >
            <div className="min-w-40 flex-1">
              <p className="font-heading text-lg font-medium">
                #{order.id.slice(0, 8)}
              </p>
              <p className="text-muted-foreground text-sm">
                {formatDate(order.createdAt, locale, { withTime: false })} ·{' '}
                {t('itemCount', { count: order.itemCount })}
              </p>
            </div>
            <p className="text-muted-foreground text-sm max-md:hidden">
              <PaymentMethodLabel paymentMethod={order.paymentMethod} />
            </p>
            <OrderStateBadge order={order} />
            <p className="min-w-20 text-right font-medium tabular-nums max-sm:ml-auto">
              {formatMoney(order.totalCents, locale)}
            </p>
            <Link
              href={{
                pathname: '/account/orders/[id]',
                params: { id: order.id },
              }}
              className="text-brand focus-visible:after:ring-ring/50 inline-flex items-center gap-1 text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-[3px] max-sm:w-full"
            >
              {t('viewDetails')}
              <ChevronRight className="size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
