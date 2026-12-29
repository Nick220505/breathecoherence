import 'server-only';

import type { Locale } from 'next-intl';

import { appointmentService } from '@/features/appointments/service';
import type { UserRole } from '@/features/auth/types';
import { isPaidWithoutStock } from '@/features/orders/payment-state';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';
import { returnService } from '@/features/returns/service';
import type { CustomerReturnRequest } from '@/features/returns/types';

import {
  CUSTOMER_NOTIFICATION_LIMIT,
  CUSTOMER_ORDER_NOTIFICATION_LIMIT,
} from './constants';
import type { Notification, ReturnRequestNotification } from './types';

export const notificationService = {
  async getForUser(
    userId: string,
    role: UserRole,
    locale: Locale,
  ): Promise<Notification[]> {
    if (role === 'THERAPIST') {
      const notifications =
        await appointmentService.getNotificationsForUser(userId);
      return notifications;
    }

    const notifications =
      role === 'USER'
        ? await getForCustomer(userId, locale)
        : await getForStaff(locale);
    return notifications;
  },
};

const getForCustomer = async (
  userId: string,
  locale: Locale,
): Promise<Notification[]> => {
  const [orders, returnRequests, appointmentNotifications] = await Promise.all([
    orderService.getAll({
      userId,
      limit: CUSTOMER_ORDER_NOTIFICATION_LIMIT,
      excludeUnpaid: true,
    }),
    returnService.getForUser(userId, locale),
    appointmentService.getNotificationsForUser(userId),
  ]);

  return sortByNewest([
    ...orders.map((order) => ({
      id: order.id,
      type: 'ORDER' as const,
      orderId: order.id,
      status: order.status,
      isPaidWithoutStock: isPaidWithoutStock(order),
      createdAt: order.createdAt.toISOString(),
    })),
    ...returnRequests.map((request) => toReturnRequestNotification(request)),
    ...appointmentNotifications,
  ]).slice(0, CUSTOMER_NOTIFICATION_LIMIT);
};

const getForStaff = async (locale: Locale): Promise<Notification[]> => {
  const [
    returnRequests,
    unfulfilledPayments,
    unfinishedRefunds,
    lowStockProducts,
  ] = await Promise.all([
    returnService.getPending(locale),
    orderService.getUnfulfilledPayments(),
    refundService.getUnfinished(),
    productService.getLowStock(locale),
  ]);

  return sortByNewest([
    ...returnRequests.map((request) =>
      toReturnRequestNotification(request, request.refundCents),
    ),
    ...unfinishedRefunds.map(
      ({ id, orderId, amountCents, provider, status, createdAt }) => ({
        id,
        type: 'REFUND' as const,
        orderId,
        amountCents,
        provider,
        status,
        createdAt: createdAt.toISOString(),
      }),
    ),
    ...unfulfilledPayments.map((order) => ({
      id: order.id,
      type: 'UNFULFILLED_PAYMENT' as const,
      orderId: order.id,
      createdAt: (order.paidWithoutStockAt ?? new Date()).toISOString(),
      customerName: order.customerName,
      customerEmail: order.customerEmail,
    })),
    ...lowStockProducts.map((product) => ({
      id: product.id,
      type: 'LOW_STOCK' as const,
      productId: product.id,
      productName: product.name,
      stock: product.stock,
      minStock: product.minStock,
      createdAt: product.updatedAt.toISOString(),
    })),
  ]);
};

const toReturnRequestNotification = (
  request: CustomerReturnRequest,
  refundCents: number | null = null,
): ReturnRequestNotification => ({
  id: request.id,
  type: 'RETURN_REQUEST',
  requestType: request.type,
  items: request.items,
  orderId: request.orderId,
  status: request.status,
  reason: request.reason,
  refundCents,
  createdAt: request.createdAt.toISOString(),
  customerName: request.customerName,
  customerEmail: request.customerEmail,
});

const sortByNewest = (notifications: Notification[]): Notification[] =>
  notifications.toSorted(
    (first, second) =>
      new Date(second.createdAt).getTime() -
      new Date(first.createdAt).getTime(),
  );
