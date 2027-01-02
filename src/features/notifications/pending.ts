import { isFutureAppointment } from '@/features/appointments/dates';
import { hasPermission } from '@/features/auth/permissions';
import type { UserRole } from '@/features/auth/types';

import type { Notification } from './types';

export function isPendingNotification(
  notification: Notification,
  role: UserRole,
): boolean {
  switch (notification.type) {
    case 'ORDER':
      return false;
    case 'LOW_STOCK':
    case 'UNFULFILLED_PAYMENT':
    case 'REFUND':
      return true;
    case 'APPOINTMENT':
      return (
        notification.isUnread &&
        (notification.event === 'REMINDER'
          ? isFutureAppointment(notification.appointmentDate, notification.hour)
          : role === 'THERAPIST')
      );
    case 'RETURN_REQUEST':
      return (
        (notification.status === 'REQUESTED') ===
        hasPermission(role, { returnRequest: ['review'] })
      );
  }
}
