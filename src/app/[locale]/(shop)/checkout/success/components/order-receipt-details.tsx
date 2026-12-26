import { useLocale, useTranslations } from 'next-intl';

import { OrderStatusBadge } from '@/components/order-status-badge';
import { Spinner } from '@/components/ui/spinner';
import type { OrderReceipt } from '@/features/checkout/types';
import { formatMoney } from '@/lib/money';

import type { OrderReceiptFailure } from './use-order-receipt';

interface OrderReceiptDetailsProps {
  receipt: OrderReceipt | null;
  failure: OrderReceiptFailure | null;
  isLoading: boolean;
  isPaymentProcessing: boolean;
  isConfirmationEmailPending: boolean;
}

export function OrderReceiptDetails({
  receipt,
  failure,
  isLoading,
  isPaymentProcessing,
  isConfirmationEmailPending,
}: Readonly<OrderReceiptDetailsProps>) {
  const t = useTranslations('OrderReceiptDetails');
  const locale = useLocale();

  const getFailureMessage = ({ errorCode }: OrderReceiptFailure) =>
    errorCode && t.has(errorCode) ? t(errorCode) : t('errorFetchingOrder');

  const getConfirmationEmailMessage = ({
    isConfirmationEmailSent,
  }: OrderReceipt) => {
    if (isConfirmationEmailSent) return t('confirmationSent');
    if (isConfirmationEmailPending) return t('confirmationSending');
    return t('confirmationNotSent');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center gap-2 py-8">
        <Spinner className="text-brand size-6" />
        <span>{t('loadingDetails')}</span>
      </div>
    );
  }

  if (failure) {
    return (
      <div className="text-destructive">
        <p>{getFailureMessage(failure)}</p>
        <p className="mt-2 text-sm">{t('tryViewOrders')}</p>
      </div>
    );
  }

  if (receipt) {
    return (
      <>
        <dl className="space-y-3 tabular-nums">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t('orderId')}</dt>
            <dd className="font-medium">#{receipt.orderId.slice(0, 8)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t('status')}</dt>
            <dd>
              <OrderStatusBadge status={receipt.status} />
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t pt-3">
            <dt className="text-muted-foreground">{t('subtotal')}</dt>
            <dd>{formatMoney(receipt.subtotalCents, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{t('tax')}</dt>
            <dd>{formatMoney(receipt.taxCents, locale)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t pt-3 font-medium">
            <dt>{t('totalAmount')}</dt>
            <dd className="font-heading text-2xl">
              {formatMoney(receipt.totalCents, locale)}
            </dd>
          </div>
        </dl>
        {!isPaymentProcessing && (
          <p className="text-muted-foreground">
            {getConfirmationEmailMessage(receipt)}
          </p>
        )}
      </>
    );
  }

  return <p className="text-muted-foreground">{t('noOrderDetails')}</p>;
}
