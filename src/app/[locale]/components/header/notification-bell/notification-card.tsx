import { hasPermission } from '@/features/auth/permissions';
import type { UserRole } from '@/features/auth/types';
import type {
  LowStockNotification,
  Notification,
} from '@/features/notifications/types';

import { AppointmentNotice } from './appointment-notice';
import { LowStockNotice } from './low-stock-notice';
import { OrderNotice } from './order-notice';
import { RefundNotice } from './refund-notice';
import { ReturnRequestNotice } from './return-request-notice';
import { UnfulfilledPaymentNotice } from './unfulfilled-payment-notice';

interface NotificationCardProps {
  notification: Notification;
  role: UserRole;
  isNew: boolean;
  onNavigate: () => void;
  onDismissAlert: (notification: LowStockNotification) => void;
  onResolve: (notificationId: string) => void;
}

export function NotificationCard({
  notification,
  role,
  isNew,
  onNavigate,
  onDismissAlert,
  onResolve,
}: Readonly<NotificationCardProps>) {
  switch (notification.type) {
    case 'ORDER':
      return (
        <OrderNotice notification={notification} onNavigate={onNavigate} />
      );
    case 'UNFULFILLED_PAYMENT':
      return (
        <UnfulfilledPaymentNotice
          notification={notification}
          onNavigate={onNavigate}
        />
      );
    case 'REFUND':
      return (
        <RefundNotice notification={notification} onNavigate={onNavigate} />
      );
    case 'LOW_STOCK':
      return (
        <LowStockNotice
          notification={notification}
          onNavigate={onNavigate}
          onDismiss={onDismissAlert}
        />
      );
    case 'APPOINTMENT':
      return (
        <AppointmentNotice
          notification={notification}
          isCustomer={role === 'USER'}
          isNew={isNew}
          onNavigate={onNavigate}
        />
      );
    case 'RETURN_REQUEST':
      return (
        <ReturnRequestNotice
          notification={notification}
          isStaff={hasPermission(role, { returnRequest: ['review'] })}
          onNavigate={onNavigate}
          onResolve={onResolve}
        />
      );
  }
}
