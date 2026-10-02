import 'server-only';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import { sendEmail } from '@/lib/email';

import { OrderEmailSendFailedError, OrderNotFoundError } from './errors';
import { orderRepository } from './repository';
import type { OrderStatus } from './validators';
import type { Order } from './schema';
import type {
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
    items: Array<{ productId: string; quantity: number; price: number }>,
  ): Promise<Order> {
    return orderRepository.createOrder(userId, total, items);
  },

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
  ): Promise<Order> {
    if (status === 'RETURNED') {
      const existingOrder = await orderRepository.findUniqueWithItems(orderId);
      if (!existingOrder) {
        throw new OrderNotFoundError();
      }

      const returnedOrder = await orderRepository.processReturn(orderId);
      if (!returnedOrder) {
        throw new OrderNotFoundError();
      }
      return returnedOrder;
    }

    return orderRepository.updateStatus(orderId, status);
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
