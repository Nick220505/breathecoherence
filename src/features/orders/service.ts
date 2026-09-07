import 'server-only';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import resend, { FROM_EMAIL } from '@/lib/email';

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
  getAll(limit?: number): Promise<OrderWithUser[]> {
    return orderRepository.findMany(limit);
  },

  getOrdersInDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<OrderWithUser[]> {
    return orderRepository.findManyInDateRange(startDate, endDate);
  },

  async getDetail(id: string): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findUniqueWithItems(id);
    if (!order) {
      throw new OrderNotFoundError();
    }
    return order;
  },

  getCount(): Promise<number> {
    return orderRepository.count();
  },

  async updateStatus(id: string, status: OrderStatus): Promise<Order> {
    return orderRepository.updateStatus(id, status);
  },

  async createOrder(
    userId: string,
    total: number,
    items: Array<{ productId: string; quantity: number; price: number }>,
  ): Promise<Order> {
    return orderRepository.createOrder(userId, total, items);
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

  async findUniqueWithItems(
    orderId: string,
  ): Promise<OrderWithItemsAndProducts> {
    const order = await orderRepository.findUniqueWithItems(orderId);
    if (!order) {
      throw new OrderNotFoundError();
    }
    return order;
  },

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
  ): Promise<Order> {
    return orderRepository.updateStatus(orderId, status);
  },

  async sendOrderConfirmationEmail({
    orderId,
    customerName,
    customerEmail,
    items,
    total,
    shippingAddress,
  }: OrderConfirmationEmailData): Promise<void> {
    const { error } = await resend.emails.send({
      from: `Breathe Coherence <${FROM_EMAIL}>`,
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

    if (error) {
      throw new OrderEmailSendFailedError();
    }
  },
};
