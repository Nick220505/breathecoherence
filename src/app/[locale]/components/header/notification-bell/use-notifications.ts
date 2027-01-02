import { useEffect, useEffectEvent, useState } from 'react';
import { useLocale } from 'next-intl';

import type { UserRole } from '@/features/auth/types';
import type { Notification } from '@/features/notifications/types';
import { refreshWhileVisible } from '@/lib/refresh-while-visible';

const REFRESH_INTERVAL_MS = 30_000;

interface UseNotificationsOptions {
  userId: string | undefined;
  role: UserRole | undefined;
  onLoad: (
    latestNotifications: Notification[],
    knownIds: Set<string> | null,
  ) => void;
}

export function useNotifications({
  userId,
  role,
  onLoad,
}: UseNotificationsOptions) {
  const locale = useLocale();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hasLoadError, setHasLoadError] = useState(false);

  const handleLoad = useEffectEvent(onLoad);

  useEffect(() => {
    if (!userId) return;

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

        handleLoad(latestNotifications, knownIds);
        knownIds = new Set(latestNotifications.map(({ id }) => id));
        setNotifications(latestNotifications);
        setHasLoadError(false);
      } catch (error) {
        console.error('Error loading notifications:', error);
        if (isActive) setHasLoadError(true);
      }
    };
    const handleNotificationRefresh = () => void loadNotifications();

    handleNotificationRefresh();
    const stopRefreshing = refreshWhileVisible(
      handleNotificationRefresh,
      REFRESH_INTERVAL_MS,
    );
    window.addEventListener('notifications:refresh', handleNotificationRefresh);

    return () => {
      isActive = false;
      setNotifications([]);
      stopRefreshing();
      window.removeEventListener(
        'notifications:refresh',
        handleNotificationRefresh,
      );
    };
  }, [userId, locale, role]);

  const removeNotification = (notificationId: string) =>
    setNotifications((currentNotifications) =>
      currentNotifications.filter(({ id }) => id !== notificationId),
    );

  const markAsRead = (notificationIds: string[]) =>
    setNotifications((currentNotifications) =>
      currentNotifications.map((notification) =>
        notification.type === 'APPOINTMENT' &&
        notificationIds.includes(notification.id)
          ? { ...notification, isUnread: false }
          : notification,
      ),
    );

  return { notifications, hasLoadError, removeNotification, markAsRead };
}
