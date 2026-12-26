import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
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

export default async function OrdersPage({
  searchParams,
}: PageProps<'/[locale]/dashboard/orders'>) {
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
    <div className="space-y-8">
      <PageHeader title={t('title')} />
      <Card className="py-2">
        <CardContent className="px-3">
          <OrderTable orders={orders} />
          <TablePagination
            pathname="/dashboard/orders"
            page={page}
            pageCount={pageCount}
          />
        </CardContent>
      </Card>
    </div>
  );
}
