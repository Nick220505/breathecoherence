import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { orderService } from '@/features/orders/service';
import { redirect } from '@/i18n/navigation';

import { OrderTable } from './components/order-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrdersPage');

  return { title: t('title') };
}

export default async function OrdersPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (session?.user?.role !== 'ADMIN' && session?.user?.role !== 'EMPLOYEE') {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('OrdersPage');
  const orders = await orderService.getAll();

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
      </CardContent>
    </Card>
  );
}
