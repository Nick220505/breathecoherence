import type { Metadata } from 'next';
import { AlertCircle, CalendarClock, PackageX } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { OrderItemName } from '@/components/order-item-name';
import { OrderStateBadge } from '@/components/order-state-badge';
import { PageHeader } from '@/components/page-header';
import { PaymentMethodLabel } from '@/components/payment-method-label';
import { ProductImage } from '@/components/product-image';
import { ReturnRequestList } from '@/components/return-request-list';
import { StatusPage } from '@/components/status-page';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { authService } from '@/features/auth/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  isPaidWithoutStock,
  isPaymentIncomplete,
} from '@/features/orders/payment-state';
import { getOrderReceipt } from '@/features/orders/receipt';
import { orderService } from '@/features/orders/service';
import type { LocalizedOrder } from '@/features/orders/types';
import { CUSTOM_BLEND_IMAGE_PATH } from '@/features/products/constants';
import { returnService } from '@/features/returns/service';
import { Link, redirect } from '@/i18n/navigation';
import { formatCalendarDate, formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

import { OrderRefunds } from './components/order-refunds';
import { RequestReturnButton } from './components/request-return-button';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('OrderDetailPage');

  return { title: t('title') };
}

export default async function OrderDetailPage({
  params,
}: PageProps<'/[locale]/account/orders/[id]'>) {
  const { id: orderId } = await params;
  const locale = await getLocale();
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
        <StatusPage
          icon={<PackageX />}
          title={t('notFoundTitle')}
          description={<p>{t('notFoundMessage')}</p>}
        >
          <Link href="/account/orders" className={buttonVariants()}>
            {t('backToOrders')}
          </Link>
        </StatusPage>
      );
    }
    throw error;
  }

  const { requests, refunds, returnableItems } = await returnService.getByOrder(
    order,
    locale,
  );
  const { subtotalCents, taxCents } = getOrderReceipt(order);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Breadcrumbs
          links={[{ name: t('orders'), href: '/account/orders' }]}
          current={`#${order.id.slice(0, 8)}`}
        />
        <PageHeader
          title={t('title')}
          description={formatDate(order.createdAt, locale)}
        >
          <OrderStateBadge order={order} />
        </PageHeader>
      </div>

      <div className="space-y-4 empty:hidden">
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
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="space-y-8">
          <ul className="divide-y border-y">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-5">
                <ProductImage
                  productId={item.productId ?? item.id}
                  imageUrl={
                    item.customBlendEssenceIds
                      ? CUSTOM_BLEND_IMAGE_PATH
                      : (item.product?.imageUrl ?? null)
                  }
                  isEssence={item.base !== null}
                  sizes="80px"
                  className="size-20"
                />
                <div className="flex min-w-0 flex-1 flex-wrap justify-between gap-x-6 gap-y-1">
                  <div className="min-w-0">
                    <h2 className="font-sans font-medium">
                      <OrderItemName item={item} />
                    </h2>
                    <p className="text-muted-foreground text-sm">
                      {t('quantity')}: {item.quantity}
                    </p>
                  </div>
                  <p className="font-medium tabular-nums">
                    {formatMoney(item.priceCents * item.quantity, locale)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {returnableItems.length > 0 && (
            <RequestReturnButton
              orderId={order.id}
              returnableItems={returnableItems}
            />
          )}
          {requests.length > 0 && <ReturnRequestList requests={requests} />}
          {refunds.length > 0 && <OrderRefunds refunds={refunds} />}
        </div>

        <aside className="bg-card space-y-6 rounded-2xl border p-6">
          <dl className="space-y-2 text-sm tabular-nums">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t('subtotal')}</dt>
              <dd>{formatMoney(subtotalCents, locale)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t('tax')}</dt>
              <dd>{formatMoney(taxCents, locale)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t pt-4 text-base font-medium">
              <dt>{t('total')}</dt>
              <dd className="font-heading text-2xl">
                {formatMoney(order.totalCents, locale)}
              </dd>
            </div>
          </dl>
          <dl className="space-y-4 border-t pt-6 text-sm">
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
        </aside>
      </div>
    </div>
  );
}
