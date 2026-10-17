import 'server-only';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import type { UserRole } from '@/features/auth/types';
import { InsufficientStockError } from '@/features/products/errors';
import { sendEmail } from '@/lib/email';

import { ORDER_STATUS_TRANSITIONS } from './constants';
import {
  InvalidOrderTransitionError,
  OrderEmailSendFailedError,
  OrderNotFoundError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
} from './errors';
import { orderRepository } from './repository';
import type { Order, ReturnRequest } from './schema';
import type {
  CreateOrderInput,
  Notification,
  OrderConfirmationEmailData,
  OrderDateRange,
  OrderFilters,
  OrderWithItemsAndProducts,
  OrderWithUser,
} from './types';
import type {
  CreateReturnRequest,
  DecideReturnRequest,
  OrderStatusUpdate,
} from './validators';

export const orderService = {
  async getAll(filters?: OrderFilters): Promise<OrderWithUser[]> {
    const orders = await orderRepository.findMany(filters);
    return orders;
  },

  async getOrdersInDateRange(
    dateRange: OrderDateRange,
  ): Promise<OrderWithUser[]> {
    const orders = await orderRepository.findManyInDateRange(dateRange);
    return orders;
  },

  async getPaidOrdersInDateRange(
    dateRange: OrderDateRange,
  ): Promise<OrderWithUser[]> {
    const orders = await orderRepository.findPaidOrdersInDateRange(dateRange);
    return orders;
  },

  async getCount(): Promise<number> {
    const orderCount = await orderRepository.count();
    return orderCount;
  },

  async getNotifications(
    userId: string,
    role: UserRole,
  ): Promise<Notification[]> {
    if (role === 'USER') {
      const [orders, returnRequests] = await Promise.all([
        orderRepository.findMany({ userId, limit: 10 }),
        orderRepository.findReturnRequestsForUser(userId),
      ]);
      const orderNotifications: Notification[] = orders.map((order) => ({
        id: order.id,
        type: 'ORDER',
        orderId: order.id,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
      }));
      const requestNotifications: Notification[] = returnRequests.map(
        (request) => ({
          id: request.id,
          type: 'RETURN_REQUEST',
          orderId: request.orderId,
          status: request.status,
          reason: request.reason,
          createdAt: request.createdAt.toISOString(),
          customerName: request.customerName,
          customerEmail: request.customerEmail,
        }),
      );

      const notifications = [...orderNotifications, ...requestNotifications]
        .toSorted(
          (first, second) =>
            new Date(second.createdAt).getTime() -
            new Date(first.createdAt).getTime(),
        )
        .slice(0, 20);
      return notifications;
    }

    const returnRequests = await orderRepository.findPendingReturnRequests();

    const notifications: Notification[] = returnRequests.map((request) => ({
      id: request.id,
      type: 'RETURN_REQUEST',
      orderId: request.orderId,
      status: request.status,
      reason: request.reason,
      createdAt: request.createdAt.toISOString(),
      customerName: request.customerName,
      customerEmail: request.customerEmail,
    }));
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

  async getReturnRequestByOrder(
    orderId: string,
    requesterId?: string,
  ): Promise<ReturnRequest | undefined> {
    const returnRequest = await orderRepository.findReturnRequestByOrder({
      orderId,
      requesterId,
    });
    return returnRequest;
  },

  async create(data: CreateOrderInput): Promise<Order> {
    const order = await orderRepository.create(data);
    return order;
  },

  async createReturnRequest({
    orderId,
    requesterId,
    reason,
  }: CreateReturnRequest & {
    orderId: string;
    requesterId: string;
  }): Promise<ReturnRequest> {
    const order = await this.getById(orderId, requesterId);
    if (order.status !== 'PAID' && order.status !== 'SHIPPED')
      throw new ReturnRequestNotAllowedError();

    const returnRequest = await orderRepository.createReturnRequest({
      orderId,
      requesterId,
      reason,
    });
    if (!returnRequest) throw new ReturnRequestAlreadyExistsError();
    return returnRequest;
  },

  async updateStatus(
    id: string,
    { status }: OrderStatusUpdate,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await this.getById(id);
    if (order.status === status) return order;
    if (!ORDER_STATUS_TRANSITIONS[order.status].includes(status))
      throw new InvalidOrderTransitionError();

    const updatedOrder = await orderRepository.updateStatus({ id, status });
    if (!updatedOrder) throw new OrderNotFoundError();

    const refreshedOrder = await this.getById(id);
    return refreshedOrder;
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

  async resolveReturnRequest(
    id: string,
    reviewerId: string,
    { status }: DecideReturnRequest,
  ): Promise<ReturnRequest> {
    const returnRequest = await orderRepository.resolveReturnRequest({
      id,
      reviewerId,
      status,
    });
    if (returnRequest) return returnRequest;

    const existingRequest = await orderRepository.findReturnRequestById(id);
    if (!existingRequest) throw new ReturnRequestNotFoundError();
    throw new ReturnRequestAlreadyResolvedError();
  },

  async sendOrderConfirmationEmail({
    orderId,
    customerName,
    customerEmail,
    items,
    total,
    shippingAddress,
  }: OrderConfirmationEmailData): Promise<void> {
    try {
      await sendEmail({
        to: [customerEmail],
        subject: `Order Confirmation #${orderId}`,
        react: OrderConfirmationEmail({
          orderId,
          customerName,
          items,
          total,
          shippingAddress,
        }),
      });
    } catch {
      throw new OrderEmailSendFailedError();
    }
  },
};
