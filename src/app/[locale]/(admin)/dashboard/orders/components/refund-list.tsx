'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
import { Button } from '@/components/ui/button';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { OrderRefund } from '@/features/refunds/types';
import type { RefundAction } from '@/features/refunds/validators';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

interface RefundListProps {
  refunds: OrderRefund[];
}

export function RefundList({ refunds }: Readonly<RefundListProps>) {
  const t = useTranslations('RefundList');
  const locale = useLocale();
  const [updatedRefunds, setUpdatedRefunds] = useState<OrderRefund[]>([]);
  const [isPending, startTransition] = useTransition();
  const { fetchConfirmed, passwordDialog } = usePasswordConfirmation();

  const getStatus = ({ provider, status, isSent }: OrderRefund) => {
    if (!provider)
      return status === 'SUCCEEDED' ? t('refundedByHand') : t('giveBackByHand');

    const providerName = t(`provider.${provider}`);
    if (status === 'SUCCEEDED')
      return t('refunded', { provider: providerName });
    if (status === 'FAILED') return t('rejected', { provider: providerName });
    return isSent
      ? t('processing', { provider: providerName })
      : t('unconfirmed', { provider: providerName });
  };

  const applyAction = (refundId: string, action: RefundAction['action']) => {
    startTransition(async () => {
      try {
        const refundAction: RefundAction = { action };
        const response = await fetchConfirmed(`/api/refunds/${refundId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(refundAction),
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          toast.error(
            errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
          );
          return;
        }

        const updatedRefund: OrderRefund = await response.json();
        setUpdatedRefunds((currentRefunds) => [
          updatedRefund,
          ...currentRefunds.filter(({ id }) => id !== refundId),
        ]);
        window.dispatchEvent(new Event('notifications:refresh'));
        if (updatedRefund.status === 'SUCCEEDED') toast.success(t('completed'));
        else toast.warning(getStatus(updatedRefund));
      } catch (error) {
        console.error('Error finishing the refund:', error);
        toast.error(t('error'));
      }
    });
  };

  const currentRefunds = refunds.map(
    (refund) => updatedRefunds.find(({ id }) => id === refund.id) ?? refund,
  );

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{t('title')}</h2>
      {currentRefunds.map((refund) => {
        const canRetry = refund.provider && refund.status !== 'SUCCEEDED';
        const canMarkAsRefunded =
          refund.status === 'FAILED' ||
          (!refund.provider && refund.status === 'PENDING');

        return (
          <article
            key={refund.id}
            className="bg-muted/40 space-y-2 rounded-md border p-4 text-sm"
          >
            <p className="font-medium">
              {formatMoney(refund.amountCents, locale)}
            </p>
            <p>{getStatus(refund)}</p>
            {refund.failureReason && (
              <p className="text-destructive wrap-anywhere">
                {t('reason', { reason: refund.failureReason })}
              </p>
            )}
            <p className="text-muted-foreground">
              {formatDate(refund.createdAt, locale)}
            </p>
            {(canRetry || canMarkAsRefunded) && (
              <div className="flex flex-wrap gap-2">
                {canRetry && (
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() => applyAction(refund.id, 'RETRY')}
                  >
                    {refund.isSent && refund.status === 'PENDING'
                      ? t('checkStatus')
                      : t('retry')}
                  </Button>
                )}
                {canMarkAsRefunded && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => applyAction(refund.id, 'MARK_AS_REFUNDED')}
                  >
                    {t('markAsRefunded')}
                  </Button>
                )}
              </div>
            )}
          </article>
        );
      })}
      <PasswordConfirmationDialog {...passwordDialog} />
    </section>
  );
}
