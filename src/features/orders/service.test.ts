import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from './service';
import { orderRepository } from './repository';
import {
  InvalidOrderTransitionError,
  OrderEmailSendFailedError,
  OrderNotFoundError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from './errors';
import { InsufficientStockError } from '@/features/products/errors';
import { sendEmail } from '@/lib/email';
import type { OrderWithItemsAndProducts, OrderWithUser } from './types';
import type { Order, OrderStatus } from './schema';
import type { OrderEditableStatus } from './validators';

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
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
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

const returnRequest: {
  id: string;
  orderId: string;
  requesterId: string;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  reviewedById: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
} = {
  id: 'return-1',
  orderId: 'order-1',
  requesterId: 'user-1',
  reason: 'The item arrived damaged',
  status: 'REQUESTED',
  reviewedById: null,
  reviewedAt: null,
  createdAt: new Date('2026-01-02T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
};

describe('OrderService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getAll', () => {
    test('passes the filters through to the repository', async () => {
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

      const result = await orderService.getAll({ userId: 'user-1', limit: 10 });

      expect(result).toEqual(summaries);
      expect(orderRepository.findMany).toHaveBeenCalledWith({
        userId: 'user-1',
        limit: 10,
      });
    });
  });

  describe('getOrdersInDateRange', () => {
    test('passes the date window through to the repository', async () => {
      const dateRange = {
        startDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-02-01T00:00:00Z'),
      };
      vi.mocked(orderRepository.findManyInDateRange).mockResolvedValue([]);

      await orderService.getOrdersInDateRange(dateRange);

      expect(orderRepository.findManyInDateRange).toHaveBeenCalledWith(
        dateRange,
      );
    });
  });

  describe('getCount', () => {
    test('returns the repository count', async () => {
      vi.mocked(orderRepository.count).mockResolvedValue(7);

      expect(await orderService.getCount()).toBe(7);
    });
  });

  describe('getNotifications', () => {
    test('asks the repository for at most ten of the user orders', async () => {
      vi.mocked(orderRepository.findMany).mockResolvedValue([]);
      vi.mocked(orderRepository.findReturnRequestsForUser).mockResolvedValue(
        [],
      );

      await orderService.getNotifications('user-1', 'USER');

      expect(orderRepository.findMany).toHaveBeenCalledWith({
        userId: 'user-1',
        limit: 10,
      });
    });
  });

  describe('getById', () => {
    test('returns the order when found', async () => {
      const order = buildOrderWithItems();
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(order);

      const result = await orderService.getById('order-1');

      expect(result).toEqual(order);
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: undefined,
      });
    });

    test('scopes the lookup to the user', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems(),
      );

      await orderService.getById('order-1', 'user-1');

      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
      });
    });

    test('throws OrderNotFoundError when not found', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.getById('order-1', 'someone-else'),
      ).rejects.toThrow(OrderNotFoundError);
    });
  });

  describe('create', () => {
    test('delegates the complete order to the repository', async () => {
      const created = buildOrder();
      vi.mocked(orderRepository.create).mockResolvedValue(created);
      const newOrder = {
        userId: 'user-1',
        total: 10,
        items: [
          {
            productId: 'product-1',
            productName: 'Tourmaline Pendant',
            productDescription: 'A pendant',
            productImageBase64: null,
            customBlendEssenceIds: null,
            quantity: 1,
            price: 10,
          },
        ],
      };

      const result = await orderService.create(newOrder);

      expect(result).toEqual(created);
      expect(orderRepository.create).toHaveBeenCalledWith(newOrder);
    });
  });

  describe('createReturnRequest', () => {
    test('creates a request for the order owner after payment', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue(
        returnRequest,
      );

      const result = await orderService.createReturnRequest({
        orderId: 'order-1',
        requesterId: 'user-1',
        reason: 'The item arrived damaged',
      });

      expect(result).toEqual(returnRequest);
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
      });
    });

    test('rejects a request for an unpaid order', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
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
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'SHIPPED' }),
      );
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue(
        undefined,
      );

      await expect(
        orderService.createReturnRequest({
          orderId: 'order-1',
          requesterId: 'user-1',
          reason: 'The item arrived damaged',
        }),
      ).rejects.toThrow(ReturnRequestAlreadyExistsError);
    });
  });

  describe('updateStatus', () => {
    test('updates the status and returns the refreshed order', async () => {
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PAID' }))
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'SHIPPED' }));
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(
        buildOrder({ status: 'SHIPPED' }),
      );

      const result = await orderService.updateStatus('order-1', {
        status: 'SHIPPED',
      });

      expect(result.status).toBe('SHIPPED');
      expect(orderRepository.updateStatus).toHaveBeenCalledWith({
        id: 'order-1',
        status: 'SHIPPED',
      });
      expect(orderRepository.updateStatus).toHaveBeenCalledTimes(1);
      expect(orderRepository.findWithItems).toHaveBeenCalledTimes(2);
    });

    test('returns the order unchanged for the same status', async () => {
      const pendingOrder = buildOrderWithItems({ status: 'PENDING' });
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(pendingOrder);

      const result = await orderService.updateStatus('order-1', {
        status: 'PENDING',
      });

      expect(result).toBe(pendingOrder);
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
      expect(orderRepository.findWithItems).toHaveBeenCalledTimes(1);
    });

    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('missing', { status: 'SHIPPED' }),
      ).rejects.toThrow(OrderNotFoundError);
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
    });

    test.each<[OrderStatus, OrderEditableStatus]>([
      ['PENDING', 'SHIPPED'],
      ['PAID', 'PENDING'],
      ['SHIPPED', 'PAID'],
      ['RETURNED', 'SHIPPED'],
    ])(
      'rejects changing the status from %s to %s',
      async (currentStatus, requestedStatus) => {
        vi.mocked(orderRepository.findWithItems).mockResolvedValue(
          buildOrderWithItems({ status: currentStatus }),
        );

        await expect(
          orderService.updateStatus('order-1', { status: requestedStatus }),
        ).rejects.toThrow(InvalidOrderTransitionError);
        expect(orderRepository.updateStatus).not.toHaveBeenCalled();
      },
    );
  });

  describe('processPayment', () => {
    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(orderService.processPayment('missing')).rejects.toThrow(
        OrderNotFoundError,
      );
      expect(orderRepository.executePaymentTransaction).not.toHaveBeenCalled();
    });

    test('returns the order unchanged when it is not PENDING', async () => {
      const paidOrder = buildOrderWithItems({ status: 'PAID' });
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(paidOrder);

      const result = await orderService.processPayment('order-1');

      expect(result).toEqual(paidOrder);
      expect(orderRepository.executePaymentTransaction).not.toHaveBeenCalled();
    });

    test('executes the payment transaction and returns the refreshed order', async () => {
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PENDING' }))
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PAID' }));
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'paid',
      );

      const result = await orderService.processPayment('order-1');

      expect(orderRepository.executePaymentTransaction).toHaveBeenCalledWith(
        'order-1',
      );
      expect(result.status).toBe('PAID');
    });

    test('treats a concurrently processed payment as success', async () => {
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PENDING' }))
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PAID' }));
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'already-processed',
      );

      const result = await orderService.processPayment('order-1');

      expect(result.status).toBe('PAID');
    });

    test('throws InsufficientStockError when the transaction ran out of stock', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PENDING' }),
      );
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'insufficient-stock',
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
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });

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
