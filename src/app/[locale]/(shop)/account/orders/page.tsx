import type { OrderStatus } from '@/features/orders/schema';
import { Package2 } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { authService } from '@/features/auth/service';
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
import { Link, redirect } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { orderService } from '@/features/orders/service';

export const dynamic = 'force-dynamic';

const statusColorMap: Record<OrderStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  PAID: 'bg-green-100 text-green-800',
  SHIPPED: 'bg-blue-100 text-blue-800',
  RETURNED: 'bg-red-100 text-red-800',
};

interface OrderHistoryPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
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
          <Link href="/store" className="inline-block">
            <Button className="w-full">{t('browseProducts')}</Button>
          </Link>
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
                <TableHead>{t('date')}</TableHead>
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
                  </TableCell>
                  <TableCell>
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: 'medium',
                      timeZone: 'America/New_York',
                    }).format(order.createdAt)}
                  </TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        'inline-block rounded-full px-2 py-1 text-xs font-medium',
                        statusColorMap[order.status],
                      )}
                    >
                      {t(`orderStatus.${order.status.toLowerCase()}`)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    ${order.total.toFixed(2)}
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
