import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { orderService } from '@/features/orders/service';
import { redirect } from '@/i18n/navigation';
import { pageNumberSchema } from '@/lib/pagination';

import { TablePagination } from '../components/table-pagination';
import { OrderTable } from './components/order-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrdersPage');

  return { title: t('title') };
}

interface OrdersPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

export default async function OrdersPage({
  searchParams,
}: Readonly<OrdersPageProps>) {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (!hasPermission(session?.user.role, { order: ['view-all'] })) {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('OrdersPage');
  const { page: requestedPage } = await searchParams;
  const {
    items: orders,
    page,
    pageCount,
  } = await orderService.getPage(pageNumberSchema.parse(requestedPage));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>
              <h1>{t('title')}</h1>
            </CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <OrderTable orders={orders} />
        <TablePagination
          pathname="/dashboard/orders"
          page={page}
          pageCount={pageCount}
        />
      </CardContent>
    </Card>
  );
}
