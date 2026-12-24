import { useEffect, useEffectEvent, useState } from 'react';

import type { ReadAppointmentNotifications } from '@/features/appointments/validators';
import type { Notification } from '@/features/notifications/types';

interface UseNewNoticesOptions {
  isOpen: boolean;
  notifications: Notification[];
  onRead: (notificationIds: string[]) => void;
}

export function useNewNotices({
  isOpen,
  notifications,
  onRead,
}: UseNewNoticesOptions) {
  const [newNoticeIds, setNewNoticeIds] = useState<string[]>([]);

  const handleRead = useEffectEvent((notificationIds: string[]) => {
    setNewNoticeIds((currentIds) => [...currentIds, ...notificationIds]);
    onRead(notificationIds);
  });

  useEffect(() => {
    const notificationIds = notifications
      .filter(
        (notification) =>
          notification.type === 'APPOINTMENT' && notification.isUnread,
      )
      .map(({ id }) => id);
    if (!isOpen || notificationIds.length === 0) return;

    const saveAsRead = async () => {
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

        handleRead(notificationIds);
      } catch (error) {
        console.error('Error marking appointment notices as read:', error);
      }
    };

    void saveAsRead();
  }, [isOpen, notifications]);

  const clearNewNotices = () => setNewNoticeIds([]);

  return { newNoticeIds, clearNewNotices };
}
