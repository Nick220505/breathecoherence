import 'server-only';

import type { Locale } from 'next-intl';

import {
  getOrderConfirmationEmailSubject,
  OrderConfirmationEmail,
} from '@/components/email-templates/order-confirmation-email';
import { activityService } from '@/features/activity/service';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import { calculateSubtotal } from '@/features/checkout/pricing';
import { InsufficientStockError } from '@/features/products/errors';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';
import { requestLimitService } from '@/features/request-limits/service';
import { taxService } from '@/features/taxes/service';
import { userService } from '@/features/users/service';
import { isRepeatedEmail, sendEmail } from '@/lib/email';
import { reportError } from '@/lib/error-alerts';
import { getPageRange, type Page } from '@/lib/pagination';

import {
  ABANDONED_ORDER_HOURS,
  CONFIRMATION_RETRY_DAYS,
  CONFIRMATION_RETRY_DELAY_MINUTES,
  MAX_RESERVED_UNITS,
  RESERVATION_DAYS,
} from './constants';
import {
  OrderAlreadyProcessedError,
  OrderCancelledError,
  OrderEmailSendFailedError,
  OrderNotFoundError,
  OrderStatusTransitionError,
  ReservationTooLargeError,
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
  TooManyReservationsError,
} from './errors';
import { toDeliveryDetails, toShippingAddress } from './mappers';
import { isPaidWithoutStock } from './payment-state';
import { getRefundCents } from './refund-amount';
import { orderRepository } from './repository';
import type { Order, OrderItem } from './schema';
import { getNextOrderStatuses } from './status-transitions';
import type {
  AbandonedOrder,
  ConfirmationRetryRunResult,
  CreateOrderInput,
  CreateReturnRequestInput,
  CustomerReturnRequest,
  DeliveryDetails,
  LocalizedOrder,
  LocalizedReturnRequest,
  OrderConfirmationEmailData,
  DailySales,
  OrderDateRange,
  OrderDetails,
  OrderFilters,
  OrderReturnRequest,
  OrderReturns,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  PendingReturnRequest,
  ReservationExpiryRunResult,
  ResolvedReturnRequest,
  SalesReportRow,
  UnfulfilledPayment,
} from './types';
import type {
  OrderEditableStatus,
  Checkout,
  DecideReturnRequest,
  OrderStatusUpdate,
} from './validators';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const orderService = {
  async getSalesReport(dateRange: OrderDateRange): Promise<SalesReportRow[]> {
    const sales = await orderRepository.findSalesReportRows(dateRange);
    return sales;
  },

  async getDailySales(dateRange: OrderDateRange): Promise<DailySales[]> {
    const dailySales = await orderRepository.findDailySales(dateRange);
    return dailySales;
  },

  async getAll(filters?: OrderFilters): Promise<OrderWithUser[]> {
    const orders = await orderRepository.findMany(filters);
    return orders;
  },

  async getPage(requestedPage: number): Promise<Page<OrderWithUser>> {
    const orderCount = await orderRepository.count();
    const { page, pageCount, limit, offset } = getPageRange(
      orderCount,
      requestedPage,
    );
    const items = await orderRepository.findMany({ limit, offset });
    return { items, page, pageCount };
  },

  async getReturnRequestsForUser(
    userId: string,
    locale: Locale,
  ): Promise<CustomerReturnRequest[]> {
    const returnRequests =
      await orderRepository.findReturnRequestsForUser(userId);
    const localizedRequests = await addRequestedItems(returnRequests, locale);
    return localizedRequests;
  },

  async getPendingReturnRequests(
    locale: Locale,
  ): Promise<PendingReturnRequest[]> {
    const returnRequests = await orderRepository.findPendingReturnRequests();
    const localizedRequests = await addRequestedItems(returnRequests, locale);
    const requestsWithRefund = await addRefundAmounts(localizedRequests);
    return requestsWithRefund;
  },

  async getUnfulfilledPayments(): Promise<UnfulfilledPayment[]> {
    const unfulfilledPayments = await orderRepository.findUnfulfilledPayments();
    return unfulfilledPayments;
  },

  async getAbandoned(): Promise<AbandonedOrder[]> {
    const abandonedOrders = await orderRepository.findAbandoned(
      new Date(Date.now() - ABANDONED_ORDER_HOURS * HOUR_MS),
    );
    return abandonedOrders;
  },

  async getPaidPendingIds(): Promise<string[]> {
    const orderIds = await orderRepository.findPaidPendingIds();
    return orderIds;
  },

  async getStatusCounts(): Promise<OrderStatusCount[]> {
    const statusCounts = await orderRepository.countByStatus();
    return statusCounts;
  },

  async getCount(): Promise<number> {
    const orderCount = await orderRepository.count();
    return orderCount;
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
    const isReservation = data.paymentMethod === 'PHYSICAL';
    const units = data.items.reduce((sum, { quantity }) => sum + quantity, 0);
    if (isReservation && units > MAX_RESERVED_UNITS)
      throw new ReservationTooLargeError();

    const order = await orderRepository.create({
      ...data,
      reservedUntil: isReservation
        ? addCalendarDays(getCurrentDateInFlorida(), RESERVATION_DAYS)
        : null,
    });
    if (!order) throw new InsufficientStockError();
    if (order === 'too-many-reservations') throw new TooManyReservationsError();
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
    staffId: string,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await this.getById(id);
    if (order.status === status) return order;

    const updatedOrder = await this.changeStatus(order, status);
    await activityService.record({
      action: 'ORDER_STATUS_CHANGED',
      staffId,
      entityId: id,
      previousValue: order.status,
      newValue: status,
    });
    return updatedOrder;
  },

  async changeStatus(
    order: OrderWithItemsAndProducts,
    status: OrderEditableStatus,
  ): Promise<OrderWithItemsAndProducts> {
    const { id } = order;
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

  async savePayPalOrderId(id: string, paypalOrderId: string): Promise<void> {
    await orderRepository.updatePayPalOrderId({ id, paypalOrderId });
  },

  async updateCardDelivery(
    id: string,
    userId: string,
    data: Checkout,
  ): Promise<void> {
    await requestLimitService.enforce('tax-calculation', userId);

    const order = await this.getById(id, userId);
    const deliveryDetails = toDeliveryDetails(data);
    const taxCounty = await getUpdatedTaxCounty(order, deliveryDetails);

    const updatedDelivery = await orderRepository.updateCardDelivery({
      id,
      userId,
      deliveryDetails,
      taxCounty,
    });
    if (updatedDelivery) return;

    const { status } = await this.getById(id, userId);
    if (status === 'CANCELLED') throw new OrderCancelledError();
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
      await activityService.record({
        action: 'RETURN_REVIEWED',
        staffId: reviewerId,
        entityId: returnRequest.orderId,
        newValue: status,
      });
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

  async cancelAbandoned(id: string): Promise<boolean> {
    const cancelledOrder = await orderRepository.cancelAbandoned(id);
    return cancelledOrder !== undefined;
  },

  async cancelExpiredReservations(): Promise<ReservationExpiryRunResult> {
    const expiredOrderIds = await orderRepository.findExpiredReservationIds(
      getCurrentDateInFlorida(),
    );
    let cancelledOrders = 0;
    let failedOrders = 0;

    for (const id of expiredOrderIds) {
      try {
        const cancelledOrder = await orderRepository.cancelReservation(id);
        if (cancelledOrder) cancelledOrders += 1;
      } catch (error) {
        failedOrders += 1;
        reportError('An expired reservation could not be cancelled:', error);
      }
    }

    return { cancelledOrders, failedOrders };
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
      try {
        const order = await this.getById(id);
        const isSent = await sendDelayedConfirmation(order);
        if (isSent) confirmationsSent += 1;
        else confirmationsFailed += 1;
      } catch (error) {
        confirmationsFailed += 1;
        reportError('A missing order confirmation could not be sent:', error);
      }
    }

    return { confirmationsSent, confirmationsFailed };
  },
};

const getUpdatedTaxCounty = async (
  order: OrderWithItemsAndProducts,
  deliveryDetails: DeliveryDetails,
): Promise<string | null> => {
  const isSameAddress =
    order.shippingAddress === deliveryDetails.shippingAddress &&
    order.shippingCity === deliveryDetails.shippingCity &&
    order.shippingState === deliveryDetails.shippingState &&
    order.shippingZipCode === deliveryDetails.shippingZipCode;
  if (order.status !== 'PENDING' || isSameAddress) return order.taxCounty;

  const { stateTaxCents, countyTaxCents, taxCounty } =
    await taxService.calculate({
      items: order.items,
      isStorePickup: false,
      shippingAddress: toShippingAddress(deliveryDetails),
    });
  const totalCents =
    calculateSubtotal(order.items) + stateTaxCents + countyTaxCents;
  if (order.totalCents !== totalCents) throw new CheckoutTotalChangedError();

  return taxCounty;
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

const addRefundAmounts = async (
  requests: CustomerReturnRequest[],
): Promise<PendingReturnRequest[]> => {
  const returnIds = requests
    .filter(({ type }) => type === 'RETURN')
    .map(({ id }) => id);
  const refundItems =
    returnIds.length > 0
      ? await orderRepository.findRequestedRefundItems(returnIds)
      : [];
  const itemsByRequest = Map.groupBy(
    refundItems,
    ({ returnRequestId }) => returnRequestId,
  );

  return requests.map((request) => {
    const items = itemsByRequest.get(request.id);
    return {
      ...request,
      refundCents: items
        ? getRefundCents(items[0].orderTotalCents, items)
        : null,
    };
  });
};
