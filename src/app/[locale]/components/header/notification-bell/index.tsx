'use client';

import { useState } from 'react';
import { Bell } from 'lucide-react';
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
import { formatHour } from '@/features/appointments/dates';
import { isPendingNotification } from '@/features/notifications/pending';
import type { Notification } from '@/features/notifications/types';
import { authClient } from '@/lib/auth-client';
import { formatCalendarDate } from '@/lib/format-date';

import { AppointmentNoticeText } from './appointment-notice-text';
import { NotificationList } from './notification-list';
import { useDismissedAlerts } from './use-dismissed-alerts';
import { useNewNotices } from './use-new-notices';
import { useNotifications } from './use-notifications';

export function NotificationBell() {
  const t = useTranslations('NotificationBell');
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const [isOpen, setIsOpen] = useState(false);
  const userId = session?.user.id;
  const role = session?.user.role;

  const { isDismissed, dismissAlert, syncDismissedAlerts } =
    useDismissedAlerts(userId);

  const announceNewNotices = (
    latestNotifications: Notification[],
    knownIds: Set<string>,
  ) => {
    for (const notification of latestNotifications) {
      if (
        role &&
        notification.type === 'APPOINTMENT' &&
        !knownIds.has(notification.id) &&
        isPendingNotification(notification, role)
      ) {
        toast.info(<AppointmentNoticeText notification={notification} />, {
          description: `${formatCalendarDate(notification.appointmentDate, locale)} · ${formatHour(notification.hour)}`,
        });
      }
    }
  };

  const { notifications, hasLoadError, removeNotification, markAsRead } =
    useNotifications({
      userId,
      role,
      onLoad: (latestNotifications, knownIds) => {
        syncDismissedAlerts(latestNotifications);
        if (knownIds) announceNewNotices(latestNotifications, knownIds);
      },
    });

  const { newNoticeIds, clearNewNotices } = useNewNotices({
    isOpen,
    notifications,
    onRead: markAsRead,
  });

  const changeOpen = (open: boolean) => {
    clearNewNotices();
    setIsOpen(open);
  };

  if (!role) return null;

  const visibleNotifications = notifications.filter(
    (notification) => !isDismissed(notification),
  );
  const pendingCount = visibleNotifications.filter((notification) =>
    isPendingNotification(notification, role),
  ).length;

  return (
    <Sheet open={isOpen} onOpenChange={changeOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={t('open')}
            title={t('open')}
          />
        }
      >
        <Bell className="h-5 w-5" />
        {pendingCount > 0 && (
          <span className="bg-destructive text-destructive-foreground absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]">
            {pendingCount > 9 ? '9+' : pendingCount}
          </span>
        )}
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b px-5 pb-4">
          <SheetTitle>{t('title')}</SheetTitle>
          <SheetDescription>{t('description')}</SheetDescription>
        </SheetHeader>
        <NotificationList
          notifications={visibleNotifications}
          role={role}
          newNoticeIds={newNoticeIds}
          hasLoadError={hasLoadError}
          onNavigate={() => setIsOpen(false)}
          onDismissAlert={dismissAlert}
          onResolve={removeNotification}
        />
      </SheetContent>
    </Sheet>
  );
}
