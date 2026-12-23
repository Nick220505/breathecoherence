'use client';

import { useEffect, useState, useTransition } from 'react';
import { Check, Bell, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { isFutureAppointment } from '@/features/appointments/dates';
import type { Notification } from '@/features/orders/types';
import { Link } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import { formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';

export function NotificationBell() {
  const t = useTranslations('NotificationBell');
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [dismissedLowStockAlerts, setDismissedLowStockAlerts] = useState<
    string[]
  >([]);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const userId = session?.user.id;
  const isStaff =
    session?.user.role === 'EMPLOYEE' || session?.user.role === 'ADMIN';
  const dismissedAlertsStorageKey = userId
    ? `breathecoherence-dismissed-low-stock-${userId}`
    : null;

  useEffect(() => {
    if (!dismissedAlertsStorageKey) return;

    const timeoutId = window.setTimeout(() => {
      const storedAlerts = window.localStorage.getItem(
        dismissedAlertsStorageKey,
      );
      if (!storedAlerts) {
        setDismissedLowStockAlerts([]);
        return;
      }

      try {
        const parsedAlerts: unknown = JSON.parse(storedAlerts);
        if (
          Array.isArray(parsedAlerts) &&
          parsedAlerts.every((alert) => typeof alert === 'string')
        ) {
          setDismissedLowStockAlerts(parsedAlerts);
          return;
        }
      } catch (error) {
        console.error('Failed to load dismissed inventory alerts:', error);
      }

      setDismissedLowStockAlerts([]);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [dismissedAlertsStorageKey]);

  useEffect(() => {
    if (!userId) return;

    let isActive = true;
    const loadNotifications = async () => {
      try {
        const response = await fetch('/api/notifications');
        if (!response.ok) return;

        const notifications: Notification[] = await response.json();
        if (isActive) setNotifications(notifications);
      } catch {
        if (isActive) setNotifications([]);
      }
    };

    void loadNotifications();
    const intervalId = window.setInterval(
      () => void loadNotifications(),
      30000,
    );
    const handleNotificationRefresh = () => void loadNotifications();
    window.addEventListener('notifications:refresh', handleNotificationRefresh);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
      window.removeEventListener(
        'notifications:refresh',
        handleNotificationRefresh,
      );
    };
  }, [userId]);

  const refreshNotifications = async () => {
    const response = await fetch('/api/notifications');
    if (!response.ok) throw new Error('Failed to refresh notifications');
    const latestNotifications: Notification[] = await response.json();
    setNotifications(latestNotifications);
  };

  const handleDecision = (
    requestId: string,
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

        if (!response.ok) {
          toast.error(t('error'));
          return;
        }

        await refreshNotifications();
        toast.success(
          status === 'APPROVED' ? t('approvedToast') : t('rejectedToast'),
        );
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

    const alertKey = `${notification.productId}:${notification.stock}`;
    const nextDismissedAlerts = [
      ...new Set([...dismissedLowStockAlerts, alertKey]),
    ];
    setDismissedLowStockAlerts(nextDismissedAlerts);
    window.localStorage.setItem(
      dismissedAlertsStorageKey,
      JSON.stringify(nextDismissedAlerts),
    );
  };

  const formatAppointmentDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  if (!session?.user) return null;

  const visibleNotifications = notifications.filter(
    (notification) =>
      notification.type !== 'LOW_STOCK' ||
      !dismissedLowStockAlerts.includes(
        `${notification.productId}:${notification.stock}`,
      ),
  );

  const pendingCount = visibleNotifications.filter(
    (notification) =>
      notification.type === 'LOW_STOCK' ||
      (notification.type === 'APPOINTMENT' &&
        notification.event === 'REMINDER' &&
        isFutureAppointment(notification.appointmentDate, notification.hour)) ||
      (notification.type === 'RETURN_REQUEST' &&
        (isStaff
          ? notification.status === 'REQUESTED'
          : notification.status !== 'REQUESTED')),
  ).length;

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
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
          {visibleNotifications.length === 0 ? (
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
                        {t(`orderStatus.${notification.status.toLowerCase()}`)}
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
                ) : notification.type === 'LOW_STOCK' ? (
                  <>
                    <div>
                      <p className="text-sm font-medium">
                        {t('lowStock', {
                          product: notification.productName,
                        })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {t('lowStockQuantity', { stock: notification.stock })}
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
                        {notification.event === 'REMINDER'
                          ? t('appointmentEvent.reminder', {
                              person: notification.counterpartyName,
                              time: `${notification.hour
                                .toString()
                                .padStart(2, '0')}:00`,
                            })
                          : t(
                              `appointmentEvent.${notification.event.toLowerCase()}`,
                              { person: notification.counterpartyName },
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
                        {notification.hour.toString().padStart(2, '0')}:00
                        {' · '}
                        {formatDate(notification.createdAt, locale)}
                      </p>
                      {notification.event === 'RESCHEDULED' &&
                        notification.previousAppointmentDate &&
                        notification.previousHour !== null && (
                          <p className="text-muted-foreground mt-1 text-xs">
                            {t('appointmentRescheduledFrom', {
                              date: formatAppointmentDate(
                                notification.previousAppointmentDate,
                              ),
                              time: `${notification.previousHour
                                .toString()
                                .padStart(2, '0')}:00`,
                            })}
                          </p>
                        )}
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href="/therapeutic-appointments"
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
                          ? t('returnRequest', {
                              customer:
                                notification.customerName ??
                                notification.customerEmail,
                              id: notification.orderId.slice(0, 8),
                            })
                          : t('returnStatus', {
                              id: notification.orderId.slice(0, 8),
                              status: t(
                                `returnStatusLabel.${notification.status.toLowerCase()}`,
                              ),
                            })}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatDate(notification.createdAt, locale)}
                      </p>
                      {isStaff && (
                        <p className="mt-2 text-sm">{notification.reason}</p>
                      )}
                    </div>
                    {isStaff && notification.status === 'REQUESTED' ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleDecision(notification.id, 'APPROVED')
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
                            handleDecision(notification.id, 'REJECTED')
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
