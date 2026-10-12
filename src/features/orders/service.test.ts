import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from './service';
import { orderRepository } from './repository';
import {
  OrderEmailSendFailedError,
  OrderNotFoundError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from './errors';
import { InsufficientStockError } from '@/features/products/errors';
import { sendEmail } from '@/lib/email';
import type {
  OrderWithItems,
  OrderWithItemsAndProducts,
  OrderWithUser,
} from './types';
import type { Order } from './schema';

vi.mock('server-only', () => ({}));
vi.mock('./repository');
vi.mock('@/lib/email');
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  OrderConfirmationEmail: vi.fn(() => null),
}));

const buildOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PENDING',
  total: 42.5,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

const buildOrderWithItems = (
  overrides: Partial<OrderWithItemsAndProducts> = {},
): OrderWithItemsAndProducts => ({
  ...buildOrder(),
  items: [
    {
      id: 'item-1',
      orderId: 'order-1',
      productId: 'product-1',
      productName: 'Tourmaline Pendant',
      productDescription: 'A pendant',
      productImageBase64: null,
      customBlendEssenceIds: null,
      quantity: 2,
      price: 21.25,
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        price: 21.25,
        imageBase64: null,
        categoryId: 'category-1',
      },
    },
  ],
  ...overrides,
});

describe('OrderService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAll', () => {
    test('passes through the repository result', async () => {
      const summaries: OrderWithUser[] = [
        {
          id: 'order-1',
          total: 42.5,
          status: 'PAID',
          createdAt: new Date(),
          user: 'john@example.com',
          itemCount: 2,
        },
      ];
      vi.mocked(orderRepository.findMany).mockResolvedValue(summaries);

      const result = await orderService.getAll(10, 'user-1');

      expect(result).toEqual(summaries);
      expect(orderRepository.findMany).toHaveBeenCalledWith(10, 'user-1');
    });
  });

  describe('getOrdersInDateRange', () => {
    test('passes the date window through to the repository', async () => {
      const start = new Date('2026-01-01T00:00:00Z');
      const end = new Date('2026-02-01T00:00:00Z');
      vi.mocked(orderRepository.findManyInDateRange).mockResolvedValue([]);

      await orderService.getOrdersInDateRange(start, end);

      expect(orderRepository.findManyInDateRange).toHaveBeenCalledWith(
        start,
        end,
      );
    });
  });

  describe('getCount', () => {
    test('returns the repository count', async () => {
      vi.mocked(orderRepository.count).mockResolvedValue(7);

      expect(await orderService.getCount()).toBe(7);
    });
  });

  describe('getDetail', () => {
    test('returns the order when found', async () => {
      const order = buildOrderWithItems();
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(order);

      const result = await orderService.getDetail('order-1');

      expect(result).toEqual(order);
      expect(orderRepository.findUniqueWithItems).toHaveBeenCalledWith(
        'order-1',
      );
    });

    test('throws OrderNotFoundError when not found', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(null);

      await expect(orderService.getDetail('missing')).rejects.toThrow(
        OrderNotFoundError,
      );
    });
  });

  describe('findUniqueWithItems', () => {
    test('scopes the lookup to the user', async () => {
      const order = buildOrderWithItems();
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(order);

      const result = await orderService.findUniqueWithItems(
        'order-1',
        'user-1',
      );

      expect(result).toEqual(order);
      expect(orderRepository.findUniqueWithItems).toHaveBeenCalledWith(
        'order-1',
        'user-1',
      );
    });

    test('throws OrderNotFoundError when the order is not visible to the user', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(null);

      await expect(
        orderService.findUniqueWithItems('order-1', 'someone-else'),
      ).rejects.toThrow(OrderNotFoundError);
    });
  });

  describe('updateStatus', () => {
    test('updates the status and returns the refreshed order', async () => {
      const shippedOrder = buildOrder({ status: 'SHIPPED' });
      const shippedOrderWithItems = { ...shippedOrder, items: [] };
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(shippedOrder);
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        shippedOrderWithItems,
      );

      const result = await orderService.updateStatus('order-1', {
        status: 'SHIPPED',
      });

      expect(result).toEqual(shippedOrderWithItems);
      expect(orderRepository.updateStatus).toHaveBeenCalledWith(
        'order-1',
        'SHIPPED',
      );
    });

    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('missing', { status: 'SHIPPED' }),
      ).rejects.toThrow(OrderNotFoundError);
      expect(orderRepository.findUniqueWithItems).not.toHaveBeenCalled();
    });
  });

  describe('createReturnRequest', () => {
    test('creates a request for the order owner after payment', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      const returnRequest = {
        id: 'return-1',
        orderId: 'order-1',
        requesterId: 'user-1',
        reason: 'The item arrived damaged',
        status: 'REQUESTED' as const,
        reviewedById: null,
        reviewedAt: null,
        createdAt: new Date('2026-01-02T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      };
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue(
        returnRequest,
      );

      const result = await orderService.createReturnRequest({
        orderId: 'order-1',
        requesterId: 'user-1',
        reason: 'The item arrived damaged',
      });

      expect(result).toEqual(returnRequest);
      expect(orderRepository.findUniqueWithItems).toHaveBeenCalledWith(
        'order-1',
        'user-1',
      );
    });

    test('rejects a request for an unpaid order', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PENDING' }),
      );

      await expect(
        orderService.createReturnRequest({
          orderId: 'order-1',
          requesterId: 'user-1',
          reason: 'The item arrived damaged',
        }),
      ).rejects.toThrow(ReturnRequestNotAllowedError);
      expect(orderRepository.createReturnRequest).not.toHaveBeenCalled();
    });

    test('rejects a duplicate request for the same order', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'SHIPPED' }),
      );
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue(null);

      await expect(
        orderService.createReturnRequest({
          orderId: 'order-1',
          requesterId: 'user-1',
          reason: 'The item arrived damaged',
        }),
      ).rejects.toThrow(ReturnRequestAlreadyExistsError);
    });
  });

  describe('createOrder', () => {
    test('delegates to the repository', async () => {
      const created = buildOrder();
      vi.mocked(orderRepository.createOrder).mockResolvedValue(created);

      const items = [
        {
          productId: 'product-1',
          productName: 'Tourmaline Pendant',
          productDescription: 'A pendant',
          productImageBase64: null,
          customBlendEssenceIds: null,
          quantity: 1,
          price: 10,
        },
      ];
      const result = await orderService.createOrder('user-1', 10, items);

      expect(result).toEqual(created);
      expect(orderRepository.createOrder).toHaveBeenCalledWith(
        'user-1',
        10,
        items,
      );
    });
  });

  describe('processPayment', () => {
    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(null);

      await expect(orderService.processPayment('missing')).rejects.toThrow(
        OrderNotFoundError,
      );
      expect(orderRepository.executePaymentTransaction).not.toHaveBeenCalled();
    });

    test('returns the order unchanged when it is not PENDING', async () => {
      const paidOrder = buildOrderWithItems({
        status: 'PAID',
      });
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        paidOrder,
      );

      const result = await orderService.processPayment('order-1');

      expect(result).toEqual(paidOrder);
      expect(orderRepository.executePaymentTransaction).not.toHaveBeenCalled();
    });

    test('executes the payment transaction and returns the refreshed order', async () => {
      const pendingOrder = buildOrderWithItems({ status: 'PENDING' });
      const paidOrder = buildOrderWithItems({ status: 'PAID' });

      vi.mocked(orderRepository.findUniqueWithItems)
        .mockResolvedValueOnce(pendingOrder)
        .mockResolvedValueOnce(paidOrder);

      const transactionResult: OrderWithItems = {
        ...buildOrder({ status: 'PAID' }),
        items: pendingOrder.items.map((item) => ({
          id: item.id,
          orderId: item.orderId,
          productId: item.productId,
          productName: item.productName,
          productDescription: item.productDescription,
          productImageBase64: item.productImageBase64,
          customBlendEssenceIds: item.customBlendEssenceIds,
          quantity: item.quantity,
          price: item.price,
        })),
      };
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        transactionResult,
      );

      const result = await orderService.processPayment('order-1');

      expect(orderRepository.executePaymentTransaction).toHaveBeenCalledWith(
        'order-1',
      );
      expect(result.status).toBe('PAID');
    });

    test('propagates InsufficientStockError from the transaction', async () => {
      vi.mocked(orderRepository.findUniqueWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PENDING' }),
      );
      vi.mocked(orderRepository.executePaymentTransaction).mockRejectedValue(
        new InsufficientStockError(),
      );

      await expect(orderService.processPayment('order-1')).rejects.toThrow(
        InsufficientStockError,
      );
    });
  });

  describe('sendOrderConfirmationEmail', () => {
    const emailData = {
      orderId: 'order-1',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      items: [{ name: 'Tourmaline Pendant', price: 21.25, quantity: 2 }],
      total: 42.5,
      shippingAddress: {
        address: '1 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
      },
    };

    test('sends the confirmation email with the expected payload', async () => {
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' } as never);

      await orderService.sendOrderConfirmationEmail(emailData);

      expect(sendEmail).toHaveBeenCalledTimes(1);
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['john@example.com'],
          subject: 'Order Confirmation #order-1',
        }),
      );
    });

    test('wraps send failures in OrderEmailSendFailedError', async () => {
      vi.mocked(sendEmail).mockRejectedValue(new Error('Resend exploded'));

      await expect(
        orderService.sendOrderConfirmationEmail(emailData),
      ).rejects.toThrow(OrderEmailSendFailedError);
    });
  });
});
