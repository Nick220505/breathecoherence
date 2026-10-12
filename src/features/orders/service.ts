import 'server-only';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import { sendEmail } from '@/lib/email';

import {
  OrderEmailSendFailedError,
  OrderNotFoundError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
} from './errors';
import { orderRepository } from './repository';
import type {
  CreateReturnRequest,
  DecideReturnRequest,
  OrderStatusUpdate,
} from './validators';
import type { Order } from './schema';
import type { UserRole } from '@/features/users/schema';
import type {
  CreateOrderItem,
  Notification,
  OrderConfirmationEmailData,
  OrderWithItemsAndProducts,
  OrderWithUser,
} from './types';

export const orderService = {
  getAll(limit?: number, userId?: string): Promise<OrderWithUser[]> {
    return orderRepository.findMany(limit, userId);
  },

  getOrdersInDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<OrderWithUser[]> {
    return orderRepository.findManyInDateRange(startDate, endDate);
  },

  getCount(): Promise<number> {
    return orderRepository.count();
  },

  async getNotifications(
    userId: string,
    role: UserRole,
  ): Promise<Notification[]> {
    if (role === 'USER') {
      const [orders, returnRequests] = await Promise.all([
        orderRepository.findMany(undefined, userId),
        orderRepository.findReturnRequestsForUser(userId),
      ]);
      const orderNotifications: Notification[] = orders
        .slice(0, 10)
        .map((order) => ({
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

      return [...orderNotifications, ...requestNotifications]
        .toSorted(
          (first, second) =>
            new Date(second.createdAt).getTime() -
            new Date(first.createdAt).getTime(),
        )
        .slice(0, 20);
    }

    const returnRequests = await orderRepository.findPendingReturnRequests();

    return returnRequests.map((request) => ({
      id: request.id,
      type: 'RETURN_REQUEST',
      orderId: request.orderId,
      status: request.status,
      reason: request.reason,
      createdAt: request.createdAt.toISOString(),
      customerName: request.customerName,
      customerEmail: request.customerEmail,
    }));
  },

  async findReturnRequestByOrder(orderId: string, requesterId?: string) {
    return orderRepository.findReturnRequestByOrder(orderId, requesterId);
  },

  async createReturnRequest({
    orderId,
    requesterId,
    reason,
  }: CreateReturnRequest & { orderId: string; requesterId: string }) {
    const order = await orderRepository.findUniqueWithItems(
      orderId,
      requesterId,
    );
    if (!order) throw new OrderNotFoundError();
    if (order.status !== 'PAID' && order.status !== 'SHIPPED') {
      throw new ReturnRequestNotAllowedError();
    }

    const returnRequest = await orderRepository.createReturnRequest({
      orderId,
      requesterId,
      reason,
    });
    if (!returnRequest) throw new ReturnRequestAlreadyExistsError();

    return returnRequest;
  },

  async resolveReturnRequest(
    requestId: string,
    reviewerId: string,
    { status }: DecideReturnRequest,
  ) {
    const returnRequest = await orderRepository.resolveReturnRequest(
      requestId,
      reviewerId,
      status,
    );
    if (returnRequest) return returnRequest;

    const existingRequest =
      await orderRepository.findReturnRequestById(requestId);
    if (!existingRequest) throw new ReturnRequestNotFoundError();
    throw new ReturnRequestAlreadyResolvedError();
  },

  async getDetail(id: string): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findUniqueWithItems(id);
    if (!order) {
      throw new OrderNotFoundError();
    }
    return order;
  },

  async findUniqueWithItems(
    orderId: string,
    userId?: string,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findUniqueWithItems(orderId, userId);
    if (!order) {
      throw new OrderNotFoundError();
    }
    return order;
  },

  async createOrder(
    userId: string,
    total: number,
    items: CreateOrderItem[],
  ): Promise<Order> {
    return orderRepository.createOrder(userId, total, items);
  },

  async updateStatus(
    orderId: string,
    { status }: OrderStatusUpdate,
  ): Promise<OrderWithItemsAndProducts> {
    const updatedOrder = await orderRepository.updateStatus(orderId, status);
    if (!updatedOrder) throw new OrderNotFoundError();

    const order = await this.findUniqueWithItems(orderId);
    return order;
  },

  async processPayment(orderId: string): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findUniqueWithItems(orderId);
    if (!order) {
      throw new OrderNotFoundError();
    }

    if (order.status !== 'PENDING') return order;

    await orderRepository.executePaymentTransaction(orderId);
    const updatedOrder = await orderRepository.findUniqueWithItems(orderId);
    if (!updatedOrder) {
      throw new OrderNotFoundError();
    }
    return updatedOrder;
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
