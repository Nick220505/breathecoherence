import { useTransition } from 'react';
import { Check, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { OrderItemName } from '@/components/order-item-name';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { ReturnRequestNotification } from '@/features/notifications/types';
import type { ResolvedReturnRequest } from '@/features/returns/types';
import type { DecideReturnRequest } from '@/features/returns/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

interface ReturnRequestNoticeProps {
  notification: ReturnRequestNotification;
  isStaff: boolean;
  onNavigate: () => void;
  onResolve: (notificationId: string) => void;
}

export function ReturnRequestNotice({
  notification,
  isStaff,
  onNavigate,
  onResolve,
}: Readonly<ReturnRequestNoticeProps>) {
  const t = useTranslations('ReturnRequestNotice');
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { fetchConfirmed, passwordDialog } = usePasswordConfirmation();
  const { requestType } = notification;
  const id = notification.orderId.slice(0, 8);
  const isAwaitingDecision = isStaff && notification.status === 'REQUESTED';

  const announceApproval = (refund: ResolvedReturnRequest['refund']) => {
    if (requestType === 'EXCHANGE') {
      toast.success(t('exchangeApprovedToast'));
      return;
    }
    if (!refund) {
      toast.success(t('approvedToast'));
      return;
    }

    const amount = formatMoney(refund.amountCents, locale);
    if (!refund.provider) toast.info(t('refundByHandToast', { amount }));
    else if (refund.status === 'FAILED' || !refund.isSent)
      toast.warning(t('refundFailedToast', { amount }));
    else toast.success(t('refundSentToast', { amount }));
  };

  const handleDecision = (status: DecideReturnRequest['status']) => {
    startTransition(async () => {
      try {
        const response = await fetchConfirmed(
          `/api/return-requests/${notification.id}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          },
        );

        if (response.status === 409) {
          window.dispatchEvent(new Event('notifications:refresh'));
          router.refresh();
          toast.error(t('alreadyReviewed'));
          return;
        }
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          toast.error(
            errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
          );
          return;
        }

        onResolve(notification.id);
        window.dispatchEvent(new Event('notifications:refresh'));
        router.refresh();
        const { refund }: ResolvedReturnRequest = await response.json();
        if (status === 'APPROVED') announceApproval(refund);
        else toast.success(t('rejectedToast'));
      } catch (error) {
        console.error('Error resolving return request:', error);
        toast.error(t('error'));
      }
    });
  };

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          {isStaff
            ? t(`requestTitle.${requestType}`, {
                customer:
                  notification.customerName ?? notification.customerEmail,
                id,
              })
            : t(`requestStatus.${requestType}`, {
                id,
                status: t(
                  `returnStatusLabel.${notification.status.toLowerCase()}`,
                ),
              })}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {formatDate(notification.createdAt, locale)}
        </p>
        <ul className="mt-2 space-y-1 text-sm">
          {notification.items.map((item, index) => (
            <li key={index} className="flex gap-2">
              <span className="shrink-0">
                {t('units', { quantity: item.quantity })}
              </span>
              <OrderItemName item={item} />
            </li>
          ))}
        </ul>
        {isStaff && (
          <p className="mt-2 text-sm wrap-anywhere">
            {t('reason', { reason: notification.reason })}
          </p>
        )}
        {isAwaitingDecision && (
          <p className="text-muted-foreground mt-2 text-sm">
            {notification.refundCents
              ? t('approvalRefund', {
                  amount: formatMoney(notification.refundCents, locale),
                })
              : t(`approvalEffect.${requestType}`)}
          </p>
        )}
      </div>
      {isAwaitingDecision ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={isPending}
            onClick={() => handleDecision('APPROVED')}
          >
            {isPending ? (
              <>
                <Spinner />
                {t('processing')}
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                {t('approve')}
              </>
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => handleDecision('REJECTED')}
          >
            <X className="h-4 w-4" />
            {t('reject')}
          </Button>
        </div>
      ) : (
        <Link
          href={{
            pathname: '/account/orders/[id]',
            params: { id: notification.orderId },
          }}
          onClick={onNavigate}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          {t('viewOrder')}
        </Link>
      )}
      <PasswordConfirmationDialog {...passwordDialog} />
    </>
  );
}
