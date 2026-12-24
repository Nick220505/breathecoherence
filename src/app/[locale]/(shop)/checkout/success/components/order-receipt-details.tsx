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
      <div className="flex justify-center py-8">
        <Spinner className="text-primary size-6" />
        <span className="ml-2">{t('loadingDetails')}</span>
      </div>
    );
  }

  if (failure) {
    return (
      <div className="text-red-500">
        <p>{getFailureMessage(failure)}</p>
        <p className="mt-2 text-sm">{t('tryViewOrders')}</p>
      </div>
    );
  }

  if (receipt) {
    return (
      <>
        <p>
          <span className="text-muted-foreground mr-2">{t('orderId')}:</span>
          <span className="font-medium">#{receipt.orderId.slice(0, 8)}</span>
        </p>
        <dl className="mx-auto max-w-sm space-y-2 text-left">
          <div className="flex justify-between gap-4 text-sm">
            <dt>{t('subtotal')}</dt>
            <dd>{formatMoney(receipt.subtotalCents, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-sm">
            <dt>{t('tax')}</dt>
            <dd>{formatMoney(receipt.taxCents, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4 font-bold">
            <dt>{t('totalAmount')}</dt>
            <dd>{formatMoney(receipt.totalCents, locale)}</dd>
          </div>
        </dl>
        <p>
          <span className="text-muted-foreground mr-2">{t('status')}:</span>
          <OrderStatusBadge status={receipt.status} />
        </p>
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
