import type { Metadata } from 'next';
import Image from 'next/image';
import { AlertCircle, ArrowLeft, CalendarClock, Package2 } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { OrderItemName } from '@/components/order-item-name';
import { OrderStateBadge } from '@/components/order-state-badge';
import { PaymentMethodLabel } from '@/components/payment-method-label';
import { ReturnRequestList } from '@/components/return-request-list';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { authService } from '@/features/auth/service';
import { getOrderReceipt } from '@/features/checkout/pricing';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  isPaidWithoutStock,
  isPaymentIncomplete,
} from '@/features/orders/payment-state';
import { orderService } from '@/features/orders/service';
import type { LocalizedOrder } from '@/features/orders/types';
import { Link, redirect } from '@/i18n/navigation';
import { formatCalendarDate, formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { OrderRefunds } from './components/order-refunds';
import { RequestReturnButton } from './components/request-return-button';

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrderDetailPage');

  return { title: t('title') };
}

export default async function OrderDetailPage({
  params,
  searchParams,
}: Readonly<OrderDetailPageProps>) {
  const { id: orderId } = await params;
  const locale = await getLocale();
  const resolvedSearchParams = await searchParams;
  const guestOrderId =
    typeof resolvedSearchParams.guestId === 'string'
      ? resolvedSearchParams.guestId
      : undefined;

  const t = await getTranslations('OrderDetailPage');
  const session = await authService.getSession();

  if (!session?.user) {
    return redirect({ href: '/login', locale });
  }

  let order: LocalizedOrder;
  try {
    order = await orderService.getLocalizedById(
      orderId,
      locale,
      session.user.id,
    );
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
  const { requests, refunds, returnableItems } = await orderService.getReturns(
    order,
    locale,
  );
  const { subtotalCents, taxCents } = getOrderReceipt(order);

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
          <div className="mt-4 space-y-4">
            {isPaymentIncomplete(order) && (
              <Alert>
                <AlertCircle />
                <AlertDescription>{t('paymentIncomplete')}</AlertDescription>
              </Alert>
            )}
            {order.status === 'PENDING' && order.reservedUntil && (
              <Alert>
                <CalendarClock />
                <AlertDescription>
                  {t('reservedUntil', {
                    date: formatCalendarDate(order.reservedUntil, locale),
                  })}
                </AlertDescription>
              </Alert>
            )}
            {isPaidWithoutStock(order) && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{t('paidWithoutStock')}</AlertDescription>
              </Alert>
            )}
            {returnableItems.length > 0 && (
              <RequestReturnButton
                orderId={order.id}
                returnableItems={returnableItems}
              />
            )}
            {requests.length > 0 && <ReturnRequestList requests={requests} />}
            {refunds.length > 0 && <OrderRefunds refunds={refunds} />}
          </div>
        </div>

        <Card className="bg-card/50 overflow-hidden p-6 shadow-lg backdrop-blur-lg">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <OrderStateBadge order={order} />
            <p className="text-muted-foreground text-sm">
              {formatDate(order.createdAt, locale)}
            </p>
          </div>

          <Separator className="mb-6" />

          <div className="space-y-6">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 sm:flex-row sm:items-center"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md">
                  <Image
                    src={
                      item.product?.imageUrl ??
                      item.productImageBase64 ??
                      '/products/flower-essence.svg'
                    }
                    alt={item.productName}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-medium">
                      <OrderItemName item={item} />
                    </h3>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-4 sm:mt-0 sm:flex-col sm:items-end">
                    <p className="text-muted-foreground text-sm">
                      {t('quantity')}: {item.quantity}
                    </p>
                    <p className="font-semibold">
                      {formatMoney(item.priceCents * item.quantity, locale)}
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
              <span>{formatMoney(subtotalCents, locale)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>{t('tax')}</span>
              <span>{formatMoney(taxCents, locale)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>{t('total')}</span>
              <span>{formatMoney(order.totalCents, locale)}</span>
            </div>
          </div>

          <Separator className="my-6" />

          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-muted-foreground">{t('paymentMethod')}</dt>
              <dd>
                <PaymentMethodLabel paymentMethod={order.paymentMethod} />
              </dd>
            </div>
            {order.shippingAddress && (
              <div>
                <dt className="text-muted-foreground">
                  {t('deliveryDetails')}
                </dt>
                <dd className="wrap-anywhere">{order.customerName}</dd>
                <dd className="wrap-anywhere">{order.shippingAddress}</dd>
                <dd className="wrap-anywhere">
                  {order.shippingCity}, {order.shippingState}{' '}
                  {order.shippingZipCode}
                </dd>
              </div>
            )}
            {order.notes && (
              <div>
                <dt className="text-muted-foreground">{t('notes')}</dt>
                <dd className="wrap-anywhere whitespace-pre-wrap">
                  {order.notes}
                </dd>
              </div>
            )}
          </dl>
        </Card>
      </div>
    </div>
  );
}
