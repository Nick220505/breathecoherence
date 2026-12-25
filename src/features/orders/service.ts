import 'server-only';

import type { Locale } from 'next-intl';

import {
  getOrderConfirmationEmailSubject,
  OrderConfirmationEmail,
} from '@/components/email-templates/order-confirmation-email';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import type { UserRole } from '@/features/auth/types';
import { InsufficientStockError } from '@/features/products/errors';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';
import { userService } from '@/features/users/service';
import { isRepeatedEmail, sendEmail } from '@/lib/email';
import { reportError } from '@/lib/error-alerts';

import {
  CONFIRMATION_RETRY_DAYS,
  CONFIRMATION_RETRY_DELAY_MINUTES,
  RESERVATION_DAYS,
} from './constants';
import {
  OrderAlreadyProcessedError,
  OrderEmailSendFailedError,
  OrderNotFoundError,
  OrderStatusTransitionError,
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
} from './errors';
import { toDeliveryDetails, toShippingAddress } from './mappers';
import { isPaidWithoutStock } from './payment-state';
import { getRefundCents } from './refund-amount';
import { orderRepository } from './repository';
import type { Order, OrderItem } from './schema';
import { getNextOrderStatuses } from './status-transitions';
import type {
  ConfirmationRetryRunResult,
  CreateOrderInput,
  CreateReturnRequestInput,
  LocalizedOrder,
  LocalizedReturnRequest,
  Notification,
  OrderConfirmationEmailData,
  OrderDateRange,
  OrderDetails,
  OrderFilters,
  OrderReturnRequest,
  OrderReturns,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  ReservationExpiryRunResult,
  ResolvedReturnRequest,
  ReturnRequestNotification,
  ReturnRequestWithCustomer,
  SalesReportRow,
} from './types';
import type {
  Checkout,
  DecideReturnRequest,
  OrderStatusUpdate,
} from './validators';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const orderService = {
  async getSalesReport(dateRange: OrderDateRange): Promise<SalesReportRow[]> {
    const sales = await orderRepository.findSalesReportRows(dateRange);
    return sales;
  },

  async getAll(filters?: OrderFilters): Promise<OrderWithUser[]> {
    const orders = await orderRepository.findMany(filters);
    return orders;
  },

  async getStatusCounts(): Promise<OrderStatusCount[]> {
    const statusCounts = await orderRepository.countByStatus();
    return statusCounts;
  },

  async getCount(): Promise<number> {
    const orderCount = await orderRepository.count();
    return orderCount;
  },

  async getNotifications(
    userId: string,
    role: UserRole,
    locale: Locale,
  ): Promise<Notification[]> {
    await userService.updateLocale(userId, locale);

    if (role === 'THERAPIST') {
      const appointmentNotifications =
        await appointmentService.getNotificationsForUser(userId);
      return appointmentNotifications;
    }

    if (role === 'USER') {
      await appointmentService.createReminderNotificationsForCustomer(userId);

      const [orders, returnRequests, appointmentNotifications] =
        await Promise.all([
          orderRepository.findMany({
            userId,
            limit: 10,
            excludeUnpaid: true,
          }),
          orderRepository.findReturnRequestsForUser(userId),
          appointmentService.getNotificationsForUser(userId),
        ]);
      const orderNotifications: Notification[] = orders.map((order) => ({
        id: order.id,
        type: 'ORDER',
        orderId: order.id,
        status: order.status,
        isPaidWithoutStock: isPaidWithoutStock(order),
        createdAt: order.createdAt.toISOString(),
      }));
      const requestNotifications = await buildReturnRequestNotifications(
        returnRequests,
        locale,
      );

      const notifications = [
        ...orderNotifications,
        ...requestNotifications,
        ...appointmentNotifications,
      ]
        .toSorted(
          (first, second) =>
            new Date(second.createdAt).getTime() -
            new Date(first.createdAt).getTime(),
        )
        .slice(0, 20);
      return notifications;
    }

    const [
      returnRequests,
      unfulfilledPayments,
      unfinishedRefunds,
      lowStockProducts,
    ] = await Promise.all([
      orderRepository.findPendingReturnRequests(),
      orderRepository.findUnfulfilledPayments(),
      refundService.getUnfinished(),
      productService.getLowStock(locale),
    ]);
    const requestNotifications = await buildReturnRequestNotifications(
      returnRequests,
      locale,
    );
    const requestsToReview = await addRefundAmounts(requestNotifications);

    const notifications: Notification[] = [
      ...requestsToReview,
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
    ].toSorted(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime(),
    );
    return notifications;
  },

  async getById(
    id: string,
    userId?: string,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findWithItems({ id, userId });
    if (!order) throw new OrderNotFoundError();
    return order;
  },

  async getLocalizedById(
    id: string,
    locale: Locale,
    userId?: string,
  ): Promise<LocalizedOrder> {
    const order = await this.getById(id, userId);
    const items = await localizeItems(order.items, locale);
    return { ...order, items };
  },

  async getDetailsById(
    id: string,
    locale: Locale,
    userId?: string,
  ): Promise<OrderDetails> {
    const order = await this.getLocalizedById(id, locale, userId);
    const { requests, refunds } = await this.getReturns(order, locale);
    return {
      ...order,
      returnRequests: requests,
      refunds: userId
        ? refunds.map((refund) => ({ ...refund, failureReason: null }))
        : refunds,
    };
  },

  async getReturns(
    { id: orderId, userId, status, items }: LocalizedOrder,
    locale: Locale,
  ): Promise<OrderReturns> {
    const [returnRequests, returnedUnits, refunds] = await Promise.all([
      orderRepository.findReturnRequestsByOrder({
        orderId,
        requesterId: userId,
      }),
      orderRepository.findReturnedUnits(orderId),
      refundService.getByOrder(orderId),
    ]);
    const requests = await addRequestedItems(returnRequests, locale);

    const canRequest =
      (status === 'PAID' || status === 'SHIPPED') &&
      requests.every((request) => request.status !== 'REQUESTED');
    const returnableItems = canRequest
      ? items
          .map((item) => ({
            orderItemId: item.id,
            productName: item.productName,
            essenceNames: item.essenceNames,
            base: item.base,
            availableQuantity:
              item.quantity - (returnedUnits.get(item.id) ?? 0),
          }))
          .filter((item) => item.availableQuantity > 0)
      : [];

    return { requests, refunds, returnableItems };
  },

  async create(data: CreateOrderInput): Promise<Order> {
    const order = await orderRepository.create({
      ...data,
      reservedUntil:
        data.paymentMethod === 'PHYSICAL'
          ? addCalendarDays(getCurrentDateInFlorida(), RESERVATION_DAYS)
          : null,
    });
    if (!order) throw new InsufficientStockError();
    return order;
  },

  async createReturnRequest(
    data: CreateReturnRequestInput,
  ): Promise<OrderReturnRequest> {
    await this.getById(data.orderId, data.requesterId);

    const creation = await orderRepository.createReturnRequest(data);
    switch (creation.outcome) {
      case 'not-allowed':
        throw new ReturnRequestNotAllowedError();
      case 'already-requested':
        throw new ReturnRequestAlreadyExistsError();
      case 'quantity-exceeded':
        throw new ReturnQuantityExceededError();
      case 'created':
        return creation.returnRequest;
    }
  },

  async updateStatus(
    id: string,
    { status }: OrderStatusUpdate,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await this.getById(id);
    if (order.status === status) return order;
    if (!getNextOrderStatuses(order).includes(status))
      throw new OrderStatusTransitionError();

    if (status === 'PAID') {
      const paidOrder = await this.processPayment(id);
      if (paidOrder.status !== status) throw new OrderStatusTransitionError();
      if (isPaidWithoutStock(order)) await sendDelayedConfirmation(paidOrder);
      return paidOrder;
    }

    if (status === 'CANCELLED' && isPaidWithoutStock(order)) {
      const cancelledPayment =
        await orderRepository.cancelUnfulfilledPayment(id);
      if (!cancelledPayment) throw new OrderStatusTransitionError();
      if (cancelledPayment.refundId)
        await refundService.send(cancelledPayment.refundId);
      const cancelledOrder = await this.getById(id);
      return cancelledOrder;
    }

    const changedOrder =
      status === 'CANCELLED'
        ? await orderRepository.cancelReservation(id)
        : await orderRepository.updateStatus({
            id,
            currentStatus: order.status,
            status,
          });
    if (!changedOrder) throw new OrderStatusTransitionError();

    const updatedOrder = await this.getById(id);
    return updatedOrder;
  },

  async updateCardDelivery(
    id: string,
    userId: string,
    data: Checkout,
  ): Promise<void> {
    const updatedDelivery = await orderRepository.updateCardDelivery({
      id,
      userId,
      deliveryDetails: toDeliveryDetails(data),
    });
    if (updatedDelivery) return;

    await this.getById(id, userId);
    throw new OrderAlreadyProcessedError();
  },

  async processPayment(orderId: string): Promise<OrderWithItemsAndProducts> {
    const order = await this.getById(orderId);
    if (order.status !== 'PENDING') return order;

    const paymentResult =
      await orderRepository.executePaymentTransaction(orderId);
    if (paymentResult === 'insufficient-stock')
      throw new InsufficientStockError();

    const paidOrder = await this.getById(orderId);
    return paidOrder;
  },

  async confirmOnlinePayment(
    orderId: string,
  ): Promise<OrderWithItemsAndProducts> {
    try {
      const paidOrder = await this.processPayment(orderId);
      return paidOrder;
    } catch (error) {
      if (error instanceof InsufficientStockError)
        await orderRepository.recordPaymentWithoutStock(orderId);
      throw error;
    }
  },

  async resolveReturnRequest(
    id: string,
    reviewerId: string,
    { status }: DecideReturnRequest,
  ): Promise<ResolvedReturnRequest> {
    const reviewedRequest = await orderRepository.resolveReturnRequest({
      id,
      reviewerId,
      status,
    });
    if (reviewedRequest) {
      const { refundId, ...returnRequest } = reviewedRequest;
      const refund = refundId ? await refundService.send(refundId) : null;
      return { ...returnRequest, refund };
    }

    const existingRequest = await orderRepository.findReturnRequestById(id);
    if (!existingRequest) throw new ReturnRequestNotFoundError();
    throw new ReturnRequestAlreadyResolvedError();
  },

  async sendOrderConfirmationEmail({
    orderId,
    customerName,
    customerEmail,
    shippingAddress,
    locale,
  }: OrderConfirmationEmailData): Promise<void> {
    const order = await this.getLocalizedById(orderId, locale);
    if (order.confirmationEmailSentAt) return;

    try {
      await sendEmail({
        to: [customerEmail],
        subject: await getOrderConfirmationEmailSubject(orderId, locale),
        react: await OrderConfirmationEmail({
          orderId,
          customerName,
          items: order.items,
          totalCents: order.totalCents,
          paymentMethod: order.paymentMethod,
          reservedUntil: order.reservedUntil,
          shippingAddress,
          locale,
        }),
        idempotencyKey: `order-confirmation/${orderId}`,
      });
    } catch (error) {
      if (isRepeatedEmail(error)) return;
      throw new OrderEmailSendFailedError();
    }

    await orderRepository.recordConfirmationEmail(orderId);
  },

  async cancelExpiredReservations(): Promise<ReservationExpiryRunResult> {
    const expiredOrderIds = await orderRepository.findExpiredReservationIds(
      getCurrentDateInFlorida(),
    );
    let cancelledOrders = 0;

    for (const id of expiredOrderIds) {
      const cancelledOrder = await orderRepository.cancelReservation(id);
      if (cancelledOrder) cancelledOrders += 1;
    }

    return { cancelledOrders };
  },

  async sendMissingConfirmations(): Promise<ConfirmationRetryRunResult> {
    const now = Date.now();
    const orderIds = await orderRepository.findMissingConfirmationIds({
      createdAfter: new Date(now - CONFIRMATION_RETRY_DAYS * DAY_MS),
      createdBefore: new Date(
        now - CONFIRMATION_RETRY_DELAY_MINUTES * MINUTE_MS,
      ),
    });
    let confirmationsSent = 0;
    let confirmationsFailed = 0;

    for (const id of orderIds) {
      const order = await this.getById(id);
      const isSent = await sendDelayedConfirmation(order);
      if (isSent) confirmationsSent += 1;
      else confirmationsFailed += 1;
    }

    return { confirmationsSent, confirmationsFailed };
  },
};

const sendDelayedConfirmation = async ({
  id: orderId,
  userId,
  customerName,
  customerEmail,
  shippingAddress,
  shippingCity,
  shippingState,
  shippingZipCode,
}: OrderWithItemsAndProducts): Promise<boolean> => {
  if (!customerEmail) return false;

  const hasAddress =
    shippingAddress && shippingCity && shippingState && shippingZipCode;
  try {
    await orderService.sendOrderConfirmationEmail({
      orderId,
      customerName: customerName ?? undefined,
      customerEmail,
      shippingAddress: hasAddress
        ? toShippingAddress({
            shippingAddress,
            shippingCity,
            shippingState,
            shippingZipCode,
          })
        : undefined,
      locale: await userService.getLocale(userId),
    });
    return true;
  } catch (error) {
    if (!(error instanceof OrderEmailSendFailedError)) throw error;
    reportError('Delayed order confirmation email failed:', error);
    return false;
  }
};

const localizeItems = async <
  Item extends Pick<
    OrderItem,
    'productId' | 'productName' | 'customBlendEssenceIds'
  >,
>(
  items: Item[],
  locale: Locale,
): Promise<(Item & { essenceNames: string[] | null })[]> => {
  const productIds = new Set(
    items.flatMap(({ productId, customBlendEssenceIds }) =>
      productId ? [productId] : (customBlendEssenceIds ?? []),
    ),
  );
  const productNames = await productService.getNames([...productIds], locale);
  const namesById = new Map(
    productNames.map((product) => [product.id, product]),
  );

  return items.map((item) => {
    const product = item.productId ? namesById.get(item.productId) : undefined;
    const isTranslated = product && product.name !== product.defaultName;
    const essenceNames = (item.customBlendEssenceIds ?? [])
      .map((essenceId) => namesById.get(essenceId)?.name)
      .filter((name) => name !== undefined);
    const hasEveryName =
      essenceNames.length > 0 &&
      essenceNames.length === item.customBlendEssenceIds?.length;

    return {
      ...item,
      productName: isTranslated ? product.name : item.productName,
      essenceNames: hasEveryName ? essenceNames : null,
    };
  });
};

const addRequestedItems = async <Request extends OrderReturnRequest>(
  returnRequests: Request[],
  locale: Locale,
): Promise<(Request & Pick<LocalizedReturnRequest, 'items'>)[]> => {
  if (returnRequests.length === 0) return [];

  const requestedItems = await orderRepository.findReturnRequestItems(
    returnRequests.map((request) => request.id),
  );
  const localizedItems = await localizeItems(requestedItems, locale);

  return returnRequests.map((request) => ({
    ...request,
    items: localizedItems
      .filter((item) => item.returnRequestId === request.id)
      .map(({ productName, essenceNames, base, quantity }) => ({
        productName,
        essenceNames,
        base,
        quantity,
      })),
  }));
};

const buildReturnRequestNotifications = async (
  returnRequests: ReturnRequestWithCustomer[],
  locale: Locale,
): Promise<ReturnRequestNotification[]> => {
  const requests = await addRequestedItems(returnRequests, locale);

  return requests.map((request) => ({
    id: request.id,
    type: 'RETURN_REQUEST',
    requestType: request.type,
    items: request.items,
    orderId: request.orderId,
    status: request.status,
    reason: request.reason,
    refundCents: null,
    createdAt: request.createdAt.toISOString(),
    customerName: request.customerName,
    customerEmail: request.customerEmail,
  }));
};

const addRefundAmounts = async (
  requests: ReturnRequestNotification[],
): Promise<ReturnRequestNotification[]> => {
  const returnIds = requests
    .filter(({ requestType }) => requestType === 'RETURN')
    .map(({ id }) => id);
  if (returnIds.length === 0) return requests;

  const refundItems = await orderRepository.findRequestedRefundItems(returnIds);
  const itemsByRequest = Map.groupBy(
    refundItems,
    ({ returnRequestId }) => returnRequestId,
  );

  return requests.map((request) => {
    const items = itemsByRequest.get(request.id);
    return items
      ? {
          ...request,
          refundCents: getRefundCents(items[0].orderTotalCents, items),
        }
      : request;
  });
};
