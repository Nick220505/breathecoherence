import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import resend, { FROM_EMAIL } from '@/lib/email';

import { EMAIL_SEND_FAILED } from './errors';
import { orderRepository } from './repository';
import type {
  OrderConfirmationEmailData,
  OrderDetail,
  OrderStatus,
  OrderSummary,
} from './validators';

export const orderService = {
  getAll(limit?: number): Promise<OrderSummary[]> {
    return orderRepository.findMany(limit);
  },

  getOrdersInDateRange(
    startDate: Date,
    endDate: Date,
  ): Promise<OrderSummary[]> {
    return orderRepository.findManyInDateRange(startDate, endDate);
  },

  async getDetail(id: string, userId?: string): Promise<OrderDetail | null> {
    if (id.startsWith('guest-')) {
      return orderRepository.findById(id);
    }
    if (!userId) return null;
    return orderRepository.findByIdAndUser(id, userId);
  },

  getOrdersByUser(userId: string): Promise<OrderDetail[]> {
    return orderRepository.findManyByUser(userId);
  },

  getCount(): Promise<number> {
    return orderRepository.count();
  },

  async updateStatus(id: string, status: OrderStatus): Promise<OrderDetail> {
    return orderRepository.updateStatus(id, status);
  },

  async createOrder(
    userId: string,
    total: number,
    items: Array<{ productId: string; quantity: number; price: number }>,
  ) {
    return orderRepository.createOrder(userId, total, items);
  },

  async processPayment(orderId: string) {
    const order = await orderRepository.findUniqueWithItems(orderId);

    if (!order) return null;

    if (order.status !== 'PENDING') return order;

    return orderRepository.executePaymentTransaction(orderId);
  },

  async findUniqueWithItems(orderId: string) {
    return orderRepository.findUniqueWithItems(orderId);
  },

  async updateOrderStatus(orderId: string, status: OrderStatus) {
    return orderRepository.updateOrderStatus(orderId, status);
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
      throw new Error(EMAIL_SEND_FAILED);
    }
  },
};
