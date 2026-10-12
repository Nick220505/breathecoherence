import { calculateCheckoutTotals } from '@/features/orders/validators';
import type { OrderStatus } from '@/features/orders/schema';
import { ArrowLeft, Package2 } from 'lucide-react';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import { auth } from '@/auth';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Link, redirect } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { orderService } from '@/features/orders/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import type {
  OrderItemWithProduct,
  OrderWithItemsAndProducts,
} from '@/features/orders/types';
import { RequestReturnButton } from './components/request-return-button';

export const dynamic = 'force-dynamic';

const statusColorMap: Record<OrderStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  PAID: 'bg-green-100 text-green-800',
  SHIPPED: 'bg-blue-100 text-blue-800',
  RETURNED: 'bg-red-100 text-red-800',
};

export default async function OrderDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}>) {
  const { id: orderId } = await params;
  const locale = await getLocale();
  const resolvedSearchParams = await searchParams;
  const guestOrderId = resolvedSearchParams.guestId as string | undefined;

  const t = await getTranslations('OrderDetailPage');
  const session = await auth();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  let order: OrderWithItemsAndProducts;
  try {
    order = await orderService.findUniqueWithItems(orderId, session.user.id);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return (
        <div className="container mx-auto px-4 py-24 text-center">
          <div className="mx-auto max-w-md space-y-8">
            <Package2 className="text-muted-foreground/50 mx-auto h-12 w-12" />
            <h1 className="text-3xl font-bold">{t('notFoundTitle')}</h1>
            <p className="text-muted-foreground mb-6">{t('notFoundMessage')}</p>
            <Link
              href="/account/orders"
              className="inline-flex items-center rounded-md bg-linear-to-r from-purple-600 to-blue-600 px-8 py-2 font-medium text-white transition-colors hover:from-purple-700 hover:to-blue-700"
            >
              {t('backToOrders')}
            </Link>
          </div>
        </div>
      );
    }
    throw error;
  }

  const isGuestOrder = !!guestOrderId;
  const returnRequest = await orderService.findReturnRequestByOrder(
    orderId,
    session.user.id,
  );
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const { tax } = calculateCheckoutTotals(subtotal);

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <div className="mx-auto max-w-4xl">
        <Link
          href={{
            pathname: '/account/orders',
            query: isGuestOrder ? { guestId: guestOrderId } : undefined,
          }}
          className="mb-8 inline-flex items-center text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('backToOrders')}
        </Link>

        <div className="mb-8">
          <div>
            <h1 className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-3xl font-bold text-transparent">
              {t('title')}
            </h1>
            <p className="text-muted-foreground mt-1">
              #{order.id.slice(0, 8)}
            </p>
          </div>
          <div className="mt-4">
            <RequestReturnButton
              orderId={order.id}
              orderStatus={order.status}
              requestStatus={returnRequest?.status ?? null}
            />
          </div>
        </div>

        <Card className="bg-card/50 overflow-hidden p-6 shadow-lg backdrop-blur-lg">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <span
              className={cn(
                'self-start rounded-full px-3 py-1 text-sm font-medium',
                statusColorMap[order.status],
              )}
            >
              {t(`status.${order.status.toLowerCase()}`)}
            </span>
            <p className="text-muted-foreground text-sm">
              {new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'America/New_York',
              }).format(new Date(order.createdAt))}
            </p>
          </div>

          <Separator className="mb-6" />

          <div className="space-y-6">
            {order.items.map((item: OrderItemWithProduct) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 sm:flex-row sm:items-center"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md">
                  <Image
                    src={
                      item.product?.imageBase64 &&
                      item.product.imageBase64.trim() !== ''
                        ? item.product.imageBase64
                        : (item.productImageBase64 ??
                          '/products/flower-essence.svg')
                    }
                    alt={item.productName}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-medium">{item.productName}</h3>
                    <p className="text-muted-foreground text-sm">
                      {t('productCategory')}: Product
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-4 sm:mt-0 sm:flex-col sm:items-end">
                    <p className="text-muted-foreground text-sm">
                      {t('quantity')}: {item.quantity}
                    </p>
                    <p className="font-semibold">
                      ${(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Separator className="my-6" />

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{t('subtotal')}</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>{t('tax')}</span>
              <span>${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>{t('total')}</span>
              <span>${order.total.toFixed(2)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
