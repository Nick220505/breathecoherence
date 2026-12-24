'use client';

import { useEffect, useEffectEvent, useState, useTransition } from 'react';
import { Check, Bell, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { z } from 'zod';

import { OrderItemName } from '@/components/order-item-name';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  isFutureAppointment,
} from '@/features/appointments/dates';
import type { AppointmentNotification } from '@/features/appointments/types';
import type { ReadAppointmentNotifications } from '@/features/appointments/validators';
import type {
  LowStockNotification,
  Notification,
  ResolvedReturnRequest,
  ReturnRequestNotification,
} from '@/features/orders/types';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

const getAlertKey = ({ productId, createdAt }: LowStockNotification) =>
  `${productId}:${createdAt}`;

const readDismissedAlerts = (storageKey: string): string[] => {
  try {
    const storedAlerts = window.localStorage.getItem(storageKey);
    return z.array(z.string()).parse(JSON.parse(storedAlerts ?? '[]'));
  } catch (error) {
    console.error('Failed to load dismissed inventory alerts:', error);
    return [];
  }
};

export function NotificationBell() {
  const t = useTranslations('NotificationBell');
  const locale = useLocale();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [newNoticeIds, setNewNoticeIds] = useState<string[]>([]);
  const [dismissedLowStockAlerts, setDismissedLowStockAlerts] = useState<
    string[]
  >([]);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const role = session?.user.role;
  const isStaff = role === 'EMPLOYEE' || role === 'ADMIN';
  const dismissedAlertsStorageKey = session?.user.id
    ? `breathecoherence-dismissed-low-stock-${session.user.id}`
    : null;

  const formatAppointmentDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

  const getAppointmentText = (notification: AppointmentNotification) => {
    const person = notification.counterpartyName;
    if (notification.event !== 'REMINDER') {
      return t(`appointmentEvent.${notification.event.toLowerCase()}`, {
        person,
      });
    }

    const time = formatHour(notification.hour);
    const today = getCurrentDateInFlorida();
    if (notification.appointmentDate === today) {
      return t('appointmentEvent.reminderToday', { person, time });
    }
    if (notification.appointmentDate === addCalendarDays(today, 1)) {
      return t('appointmentEvent.reminderTomorrow', { person, time });
    }
    return t('appointmentEvent.reminder', { person, time });
  };

  const isPendingNotice = (notification: AppointmentNotification) =>
    notification.isUnread &&
    (notification.event === 'REMINDER'
      ? isFutureAppointment(notification.appointmentDate, notification.hour)
      : role === 'THERAPIST');

  const announceNewNotices = useEffectEvent(
    (latestNotifications: Notification[], knownIds: Set<string>) => {
      for (const notification of latestNotifications) {
        if (
          notification.type === 'APPOINTMENT' &&
          !knownIds.has(notification.id) &&
          isPendingNotice(notification)
        ) {
          toast.info(getAppointmentText(notification), {
            description: `${formatAppointmentDate(notification.appointmentDate)} · ${formatHour(notification.hour)}`,
          });
        }
      }
    },
  );

  useEffect(() => {
    if (!dismissedAlertsStorageKey) return;

    let isActive = true;
    let knownIds: Set<string> | null = null;
    const loadNotifications = async () => {
      try {
        const response = await fetch(`/api/notifications?locale=${locale}`);
        if (!isActive) return;
        if (!response.ok) {
          setHasLoadError(true);
          return;
        }

        const latestNotifications: Notification[] = await response.json();
        if (!isActive) return;

        const currentAlertKeys = latestNotifications.flatMap((notification) =>
          notification.type === 'LOW_STOCK' ? [getAlertKey(notification)] : [],
        );
        const currentDismissedAlerts = readDismissedAlerts(
          dismissedAlertsStorageKey,
        ).filter((alertKey) => currentAlertKeys.includes(alertKey));
        window.localStorage.setItem(
          dismissedAlertsStorageKey,
          JSON.stringify(currentDismissedAlerts),
        );

        if (knownIds) announceNewNotices(latestNotifications, knownIds);
        knownIds = new Set(latestNotifications.map(({ id }) => id));
        setDismissedLowStockAlerts(currentDismissedAlerts);
        setNotifications(latestNotifications);
        setHasLoadError(false);
      } catch (error) {
        console.error('Error loading notifications:', error);
        if (isActive) setHasLoadError(true);
      }
    };
    const handleNotificationRefresh = () => void loadNotifications();

    handleNotificationRefresh();
    const intervalId = window.setInterval(handleNotificationRefresh, 30000);
    window.addEventListener('notifications:refresh', handleNotificationRefresh);

    return () => {
      isActive = false;
      setNotifications([]);
      window.clearInterval(intervalId);
      window.removeEventListener(
        'notifications:refresh',
        handleNotificationRefresh,
      );
    };
  }, [dismissedAlertsStorageKey, locale, role]);

  useEffect(() => {
    const notificationIds = notifications
      .filter(
        (notification) =>
          notification.type === 'APPOINTMENT' && notification.isUnread,
      )
      .map(({ id }) => id);
    if (!isOpen || notificationIds.length === 0) return;

    const markAsRead = async () => {
      const readNotifications: ReadAppointmentNotifications = {
        notificationIds,
      };

      try {
        const response = await fetch(
          '/api/therapeutic-appointments/notifications',
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(readNotifications),
          },
        );
        if (!response.ok) throw new Error('Failed to mark notices as read');

        setNewNoticeIds((currentIds) => [...currentIds, ...notificationIds]);
        setNotifications((currentNotifications) =>
          currentNotifications.map((notification) =>
            notificationIds.includes(notification.id)
              ? { ...notification, isUnread: false }
              : notification,
          ),
        );
      } catch (error) {
        console.error('Error marking appointment notices as read:', error);
      }
    };

    void markAsRead();
  }, [isOpen, notifications]);

  const changeOpen = (open: boolean) => {
    setNewNoticeIds([]);
    setIsOpen(open);
  };

  const announceApproval = (
    requestType: ReturnRequestNotification['requestType'],
    refund: ResolvedReturnRequest['refund'],
  ) => {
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

  const handleDecision = (
    { id: requestId, requestType }: ReturnRequestNotification,
    status: 'APPROVED' | 'REJECTED',
  ) => {
    setPendingRequestId(requestId);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/return-requests/${requestId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });

        if (response.status === 409) {
          window.dispatchEvent(new Event('notifications:refresh'));
          router.refresh();
          toast.error(t('alreadyReviewed'));
          return;
        }
        if (!response.ok) {
          toast.error(t('error'));
          return;
        }

        setNotifications((currentNotifications) =>
          currentNotifications.filter(({ id }) => id !== requestId),
        );
        window.dispatchEvent(new Event('notifications:refresh'));
        router.refresh();
        const { refund }: ResolvedReturnRequest = await response.json();
        if (status === 'APPROVED') announceApproval(requestType, refund);
        else toast.success(t('rejectedToast'));
      } catch (error) {
        console.error('Error resolving return request:', error);
        toast.error(t('error'));
      } finally {
        setPendingRequestId(null);
      }
    });
  };

  const dismissLowStockAlert = (notification: Notification) => {
    if (notification.type !== 'LOW_STOCK' || !dismissedAlertsStorageKey) return;

    const nextDismissedAlerts = [
      ...dismissedLowStockAlerts,
      getAlertKey(notification),
    ];
    setDismissedLowStockAlerts(nextDismissedAlerts);
    window.localStorage.setItem(
      dismissedAlertsStorageKey,
      JSON.stringify(nextDismissedAlerts),
    );
  };

  if (!session?.user) return null;

  const visibleNotifications = notifications.filter(
    (notification) =>
      notification.type !== 'LOW_STOCK' ||
      !dismissedLowStockAlerts.includes(getAlertKey(notification)),
  );

  const pendingCount = visibleNotifications.filter(
    (notification) =>
      notification.type === 'LOW_STOCK' ||
      notification.type === 'UNFULFILLED_PAYMENT' ||
      notification.type === 'REFUND' ||
      (notification.type === 'APPOINTMENT' && isPendingNotice(notification)) ||
      (notification.type === 'RETURN_REQUEST' &&
        (isStaff
          ? notification.status === 'REQUESTED'
          : notification.status !== 'REQUESTED')),
  ).length;

  return (
    <Sheet open={isOpen} onOpenChange={changeOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={t('open')}
          title={t('open')}
        >
          <Bell className="h-5 w-5" />
          {pendingCount > 0 && (
            <span className="bg-destructive text-destructive-foreground absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]">
              {pendingCount > 9 ? '9+' : pendingCount}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b px-5 pb-4">
          <SheetTitle>{t('title')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-5 pb-6">
          {hasLoadError && (
            <p role="alert" className="text-destructive pt-3 text-sm">
              {t('loadError')}
            </p>
          )}
          {visibleNotifications.length === 0 && !hasLoadError ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {t('empty')}
            </p>
          ) : (
            visibleNotifications.map((notification) => (
              <article
                key={`${notification.type}-${notification.id}`}
                className="bg-muted/40 space-y-3 rounded-md border p-3"
              >
                {notification.type === 'ORDER' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {t('orderTitle', {
                          id: notification.orderId.slice(0, 8),
                        })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {notification.isPaidWithoutStock
                          ? t('paidWithoutStock')
                          : t(
                              `orderStatus.${notification.status.toLowerCase()}`,
                            )}
                        {' · '}
                        {formatDate(notification.createdAt, locale)}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={{
                          pathname: '/account/orders/[id]',
                          params: { id: notification.orderId },
                        }}
                        onClick={() => setIsOpen(false)}
                      >
                        {t('viewOrder')}
                      </Link>
                    </Button>
                  </>
                ) : notification.type === 'UNFULFILLED_PAYMENT' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {t('unfulfilledPayment', {
                          customer:
                            notification.customerName ??
                            notification.customerEmail,
                          id: notification.orderId.slice(0, 8),
                        })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatDate(notification.createdAt, locale)}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href="/dashboard/orders"
                        onClick={() => setIsOpen(false)}
                      >
                        {t('viewOrders')}
                      </Link>
                    </Button>
                  </>
                ) : notification.type === 'REFUND' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {notification.provider
                          ? t('unfinishedRefund', {
                              amount: formatMoney(
                                notification.amountCents,
                                locale,
                              ),
                              id: notification.orderId.slice(0, 8),
                            })
                          : t('refundByHand', {
                              amount: formatMoney(
                                notification.amountCents,
                                locale,
                              ),
                              id: notification.orderId.slice(0, 8),
                            })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatDate(notification.createdAt, locale)}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href="/dashboard/orders"
                        onClick={() => setIsOpen(false)}
                      >
                        {t('viewOrders')}
                      </Link>
                    </Button>
                  </>
                ) : notification.type === 'LOW_STOCK' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {t('lowStock', {
                          product: notification.productName,
                        })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {t('lowStockQuantity', {
                          stock: notification.stock,
                          minStock: notification.minStock,
                        })}
                        {' · '}
                        {formatDate(notification.createdAt, locale)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href="/dashboard/products"
                          onClick={() => setIsOpen(false)}
                        >
                          {t('viewProducts')}
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="text-green-600 hover:text-green-700"
                        aria-label={t('resolveLowStock')}
                        title={t('resolveLowStock')}
                        onClick={() => dismissLowStockAlert(notification)}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                ) : notification.type === 'APPOINTMENT' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {getAppointmentText(notification)}
                        {newNoticeIds.includes(notification.id) && (
                          <span className="bg-primary text-primary-foreground ml-2 rounded-full px-2 py-0.5 text-xs">
                            {t('new')}
                          </span>
                        )}
                      </p>
                      {session.user.role === 'USER' &&
                        notification.priceCents !== null && (
                          <p className="border-primary bg-primary/10 text-primary mt-2 rounded-md border-2 px-3 py-2 text-sm font-bold">
                            {t('appointmentCashPayment', {
                              price: formatMoney(
                                notification.priceCents,
                                locale,
                              ),
                            })}
                          </p>
                        )}
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatAppointmentDate(notification.appointmentDate)}
                        {' · '}
                        {formatHour(notification.hour)}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {t('appointmentNoticeDate', {
                          date: formatDate(notification.createdAt, locale),
                        })}
                      </p>
                      {notification.event === 'RESCHEDULED' &&
                        notification.previousAppointmentDate &&
                        notification.previousHour !== null && (
                          <p className="text-muted-foreground mt-1 text-xs">
                            {t('appointmentRescheduledFrom', {
                              date: formatAppointmentDate(
                                notification.previousAppointmentDate,
                              ),
                              time: formatHour(notification.previousHour),
                            })}
                          </p>
                        )}
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={
                          session.user.role === 'USER'
                            ? { pathname: '/account', hash: 'appointments' }
                            : '/therapeutic-appointments'
                        }
                        onClick={() => setIsOpen(false)}
                      >
                        {t('viewAppointments')}
                      </Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {isStaff
                          ? t(`requestTitle.${notification.requestType}`, {
                              customer:
                                notification.customerName ??
                                notification.customerEmail,
                              id: notification.orderId.slice(0, 8),
                            })
                          : t(`requestStatus.${notification.requestType}`, {
                              id: notification.orderId.slice(0, 8),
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
                      {isStaff && notification.status === 'REQUESTED' && (
                        <p className="text-muted-foreground mt-2 text-sm">
                          {notification.refundCents
                            ? t('approvalRefund', {
                                amount: formatMoney(
                                  notification.refundCents,
                                  locale,
                                ),
                              })
                            : t(`approvalEffect.${notification.requestType}`)}
                        </p>
                      )}
                    </div>
                    {isStaff && notification.status === 'REQUESTED' ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleDecision(notification, 'APPROVED')
                          }
                        >
                          <Check className="h-4 w-4" />
                          {pendingRequestId === notification.id
                            ? t('processing')
                            : t('approve')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            handleDecision(notification, 'REJECTED')
                          }
                        >
                          <X className="h-4 w-4" />
                          {t('reject')}
                        </Button>
                      </div>
                    ) : (
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href={{
                            pathname: '/account/orders/[id]',
                            params: { id: notification.orderId },
                          }}
                          onClick={() => setIsOpen(false)}
                        >
                          {t('viewOrder')}
                        </Link>
                      </Button>
                    )}
                  </>
                )}
              </article>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
