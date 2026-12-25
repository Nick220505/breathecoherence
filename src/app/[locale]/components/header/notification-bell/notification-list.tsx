import { Bell } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty';
import type { UserRole } from '@/features/auth/types';
import type {
  LowStockNotification,
  Notification,
} from '@/features/notifications/types';

import { NotificationCard } from './notification-card';

interface NotificationListProps {
  notifications: Notification[];
  role: UserRole;
  newNoticeIds: string[];
  hasLoadError: boolean;
  onNavigate: () => void;
  onDismissAlert: (notification: LowStockNotification) => void;
  onResolve: (notificationId: string) => void;
}

export function NotificationList({
  notifications,
  role,
  newNoticeIds,
  hasLoadError,
  onNavigate,
  onDismissAlert,
  onResolve,
}: Readonly<NotificationListProps>) {
  const t = useTranslations('NotificationList');

  return (
    <div className="space-y-3 px-5 pb-6">
      {hasLoadError && (
        <p role="alert" className="text-destructive pt-3 text-sm">
          {t('loadError')}
        </p>
      )}
      {notifications.length === 0 && !hasLoadError ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <Bell />
            </EmptyMedia>
            <EmptyDescription>{t('empty')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        notifications.map((notification) => (
          <article
            key={`${notification.type}-${notification.id}`}
            className="bg-muted/40 space-y-3 rounded-md border p-3"
          >
            <NotificationCard
              notification={notification}
              role={role}
              isNew={newNoticeIds.includes(notification.id)}
              onNavigate={onNavigate}
              onDismissAlert={onDismissAlert}
              onResolve={onResolve}
            />
          </article>
        ))
      )}
    </div>
  );
}
