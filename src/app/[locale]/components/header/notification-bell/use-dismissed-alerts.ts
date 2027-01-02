import { useState } from 'react';
import { z } from 'zod';

import type {
  LowStockNotification,
  Notification,
} from '@/features/notifications/types';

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

export function useDismissedAlerts(userId: string | undefined) {
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const storageKey = `breathecoherence-dismissed-low-stock-${userId}`;

  const saveDismissedAlerts = (alertKeys: string[]) => {
    window.localStorage.setItem(storageKey, JSON.stringify(alertKeys));
    setDismissedAlerts(alertKeys);
  };

  const syncDismissedAlerts = (notifications: Notification[]) => {
    const currentAlertKeys = notifications.flatMap((notification) =>
      notification.type === 'LOW_STOCK' ? [getAlertKey(notification)] : [],
    );
    saveDismissedAlerts(
      readDismissedAlerts(storageKey).filter((alertKey) =>
        currentAlertKeys.includes(alertKey),
      ),
    );
  };

  const dismissAlert = (notification: LowStockNotification) =>
    saveDismissedAlerts([...dismissedAlerts, getAlertKey(notification)]);

  const isDismissed = (notification: Notification) =>
    notification.type === 'LOW_STOCK' &&
    dismissedAlerts.includes(getAlertKey(notification));

  return { isDismissed, dismissAlert, syncDismissedAlerts };
}
