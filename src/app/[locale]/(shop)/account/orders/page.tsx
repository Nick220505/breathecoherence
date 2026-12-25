import type { Metadata } from 'next';
import { Package2 } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { OrderStateBadge } from '@/components/order-state-badge';
import { PaymentMethodLabel } from '@/components/payment-method-label';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { authService } from '@/features/auth/service';
import { orderService } from '@/features/orders/service';
import { Link, redirect } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

interface OrderHistoryPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrderHistoryPage');

  return { title: t('title'), description: t('subtitle') };
}

export default async function OrderHistoryPage({
  searchParams,
}: Readonly<OrderHistoryPageProps>) {
  const locale = await getLocale();
  const resolvedSearchParams = await searchParams;
  const guestOrderId =
    typeof resolvedSearchParams.guestId === 'string'
      ? resolvedSearchParams.guestId
      : undefined;

  const t = await getTranslations('OrderHistoryPage');
  const session = await authService.getSession();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  const orders = await orderService.getAll({ userId: session.user.id });

  const isGuestView = !!guestOrderId;

  if (orders.length === 0) {
    return (
      <div className="container mx-auto px-4 py-8 md:py-12">
        <div className="mx-auto max-w-md space-y-8">
          <Package2 className="text-muted-foreground/50 mx-auto h-12 w-12" />
          <h1 className="text-3xl font-bold">{t('noOrdersTitle')}</h1>
          <p className="text-muted-foreground mb-6">{t('noOrdersMessage')}</p>
          <Button asChild>
            <Link href="/store">{t('browseProducts')}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <h1 className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
            {isGuestView ? t('guestOrderTitle') : t('title')}
          </h1>
          <p className="text-muted-foreground mt-2">
            {isGuestView ? t('guestOrderSubtitle') : t('subtitle')}
          </p>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('orderId')}</TableHead>
                <TableHead className="hidden sm:table-cell">
                  {t('date')}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t('paymentMethod')}
                </TableHead>
                <TableHead>{t('status')}</TableHead>
                <TableHead className="text-right">{t('total')}</TableHead>
                <TableHead className="text-right">{t('actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    #{order.id.slice(0, 8)}
                    <span className="text-muted-foreground block text-xs font-normal sm:hidden">
                      {formatDate(order.createdAt, locale, { withTime: false })}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {formatDate(order.createdAt, locale, { withTime: false })}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <PaymentMethodLabel paymentMethod={order.paymentMethod} />
                  </TableCell>
                  <TableCell>
                    <OrderStateBadge order={order} />
                  </TableCell>
                  <TableCell className="text-right">
                    {formatMoney(order.totalCents, locale)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={{
                          pathname: '/account/orders/[id]',
                          params: { id: order.id },
                          query: isGuestView
                            ? { guestId: guestOrderId }
                            : undefined,
                        }}
                      >
                        {t('viewDetails')}
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
