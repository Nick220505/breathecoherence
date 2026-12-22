import 'server-only';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import { appointmentService } from '@/features/appointments/service';
import type { UserRole } from '@/features/auth/types';
import { InsufficientStockError } from '@/features/products/errors';
import { productService } from '@/features/products/service';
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
import type { Order, ReturnRequest } from './schema';
import type {
  CreateOrderInput,
  DailyOrderTotal,
  Notification,
  OrderConfirmationEmailData,
  OrderDateRange,
  OrderFilters,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
  SalesReportRow,
} from './types';
import type {
  CreateReturnRequest,
  DecideReturnRequest,
  OrderStatusUpdate,
} from './validators';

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

  async getDailyPaidTotals(
    dateRange: OrderDateRange,
  ): Promise<DailyOrderTotal[]> {
    const dailyTotals = await orderRepository.sumPaidByDay(dateRange);
    return dailyTotals;
  },

  async getCount(): Promise<number> {
    const orderCount = await orderRepository.count();
    return orderCount;
  },

  async getNotifications(
    userId: string,
    role: UserRole,
  ): Promise<Notification[]> {
    if (role === 'THERAPIST') {
      const appointmentNotifications =
        await appointmentService.getNotificationsForUser(userId);
      return appointmentNotifications;
    }

    if (role === 'USER') {
      await appointmentService.createReminderNotificationsForCustomer(userId);

      const [orders, returnRequests, appointmentNotifications] =
        await Promise.all([
          orderRepository.findMany({ userId, limit: 10 }),
          orderRepository.findReturnRequestsForUser(userId),
          appointmentService.getNotificationsForUser(userId),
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

    const returnRequests = await orderRepository.findPendingReturnRequests();
    const lowStockProducts = await productService.getLowStock();

    const notifications: Notification[] = [
      ...returnRequests.map((request) => ({
        id: request.id,
        type: 'RETURN_REQUEST' as const,
        orderId: request.orderId,
        status: request.status,
        reason: request.reason,
        createdAt: request.createdAt.toISOString(),
        customerName: request.customerName,
        customerEmail: request.customerEmail,
      })),
      ...lowStockProducts.map((product) => ({
        id: product.id,
        type: 'LOW_STOCK' as const,
        productId: product.id,
        productName: product.name,
        stock: product.stock,
        createdAt: product.updatedAt.toISOString(),
      })),
    ]
      .toSorted(
        (first, second) =>
          new Date(second.createdAt).getTime() -
          new Date(first.createdAt).getTime(),
      )
      .slice(0, 20);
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
    const paidOrder = await this.processPayment(id);
    if (status === 'PAID') return paidOrder;

    const updatedOrder = await orderRepository.updateStatus({ id, status });
    if (!updatedOrder) throw new OrderNotFoundError();

    const order = await this.getById(id);
    return order;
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
    totalCents,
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
          totalCents,
          shippingAddress,
        }),
        idempotencyKey: `order-confirmation/${orderId}`,
      });
    } catch {
      throw new OrderEmailSendFailedError();
    }
  },
};
