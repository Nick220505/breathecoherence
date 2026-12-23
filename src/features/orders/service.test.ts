import { beforeEach, describe, expect, test, vi } from 'vitest';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import { appointmentService } from '@/features/appointments/service';
import { InsufficientStockError } from '@/features/products/errors';
import { productService } from '@/features/products/service';
import { userService } from '@/features/users/service';
import { sendEmail } from '@/lib/email';

import {
  OrderAlreadyProcessedError,
  OrderEmailSendFailedError,
  OrderNotFoundError,
  OrderStatusTransitionError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from './errors';
import { orderRepository } from './repository';
import type { Order, OrderStatus, PaymentMethod } from './schema';
import { orderService } from './service';
import type {
  CreateOrderInput,
  OrderConfirmationEmailData,
  OrderDelivery,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
} from './types';
import type { Checkout, OrderEditableStatus } from './validators';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  orderRepository: {
    findMany: vi.fn(),
    countByStatus: vi.fn(),
    sumPaidByDay: vi.fn(),
    count: vi.fn(),
    findReturnRequestsForUser: vi.fn(),
    findPendingReturnRequests: vi.fn(),
    findWithItems: vi.fn(),
    findDelivery: vi.fn(),
    create: vi.fn(),
    createReturnRequest: vi.fn(),
    updateStatus: vi.fn(),
    updateCardDelivery: vi.fn(),
    cancelReservation: vi.fn(),
    executePaymentTransaction: vi.fn(),
  },
}));
vi.mock('@/lib/email');
vi.mock('@/features/users/service', () => ({
  userService: { updateLocale: vi.fn() },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    createReminderNotificationsForCustomer: vi.fn(),
    getNotificationsForUser: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: {
    getLowStock: vi.fn(),
  },
}));
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  getOrderConfirmationEmailSubject: (orderId: string, locale: string) =>
    Promise.resolve(`${locale} subject #${orderId}`),
  OrderConfirmationEmail: vi.fn(() => Promise.resolve(null)),
}));

const buildOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PENDING',
  totalCents: 4250,
  paymentMethod: null,
  customerName: null,
  customerEmail: null,
  shippingAddress: null,
  shippingCity: null,
  shippingState: null,
  shippingZipCode: null,
  notes: null,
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
      priceCents: 2125,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        priceCents: 2125,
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
    vi.mocked(
      appointmentService.createReminderNotificationsForCustomer,
    ).mockResolvedValue(undefined);
    vi.mocked(productService.getLowStock).mockResolvedValue([]);
    vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue([]);
  });

  describe('getAll', () => {
    test('passes the filters through to the repository', async () => {
      const summaries: OrderWithUser[] = [
        {
          id: 'order-1',
          totalCents: 4250,
          status: 'PAID',
          paymentMethod: 'CARD',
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

  describe('getStatusCounts', () => {
    test('returns the per-status counts from the repository', async () => {
      const statusCounts: OrderStatusCount[] = [
        { status: 'PENDING', count: 2 },
        { status: 'PAID', count: 5 },
      ];
      vi.mocked(orderRepository.countByStatus).mockResolvedValue(statusCounts);

      const result = await orderService.getStatusCounts();

      expect(result).toEqual(statusCounts);
      expect(orderRepository.countByStatus).toHaveBeenCalledTimes(1);
    });
  });

  describe('getDailyPaidTotals', () => {
    test('passes the date window through to the repository', async () => {
      const dateRange = {
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      };
      vi.mocked(orderRepository.sumPaidByDay).mockResolvedValue([]);

      await orderService.getDailyPaidTotals(dateRange);

      expect(orderRepository.sumPaidByDay).toHaveBeenCalledWith(dateRange);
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

      await orderService.getNotifications('user-1', 'USER', 'es');

      expect(
        appointmentService.createReminderNotificationsForCustomer,
      ).toHaveBeenCalledWith('user-1');
      expect(orderRepository.findMany).toHaveBeenCalledWith({
        userId: 'user-1',
        limit: 10,
      });
      expect(appointmentService.getNotificationsForUser).toHaveBeenCalledWith(
        'user-1',
      );
    });

    test('returns only appointment notifications for therapists', async () => {
      const appointmentNotifications = [
        {
          id: 'appointment-event-1',
          type: 'APPOINTMENT' as const,
          event: 'BOOKED' as const,
          appointmentDate: '2027-01-04',
          hour: 9,
          previousAppointmentDate: null,
          previousHour: null,
          counterpartyName: 'Casey Customer',
          priceCents: 5_000,
          isUnread: true,
          createdAt: '2026-12-12T12:00:00.000Z',
        },
      ];
      vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue(
        appointmentNotifications,
      );

      await expect(
        orderService.getNotifications('therapist-1', 'THERAPIST', 'es'),
      ).resolves.toEqual(appointmentNotifications);
      expect(userService.updateLocale).toHaveBeenCalledWith(
        'therapist-1',
        'es',
      );
      expect(appointmentService.getNotificationsForUser).toHaveBeenCalledWith(
        'therapist-1',
      );
      expect(
        appointmentService.createReminderNotificationsForCustomer,
      ).not.toHaveBeenCalled();
      expect(orderRepository.findPendingReturnRequests).not.toHaveBeenCalled();
      expect(productService.getLowStock).not.toHaveBeenCalled();
    });

    test('includes low-stock alerts for staff', async () => {
      vi.mocked(orderRepository.findPendingReturnRequests).mockResolvedValue(
        [],
      );
      vi.mocked(productService.getLowStock).mockResolvedValue([
        {
          id: 'product-1',
          name: 'Tourmaline Pendant',
          stock: 5,
          minStock: 15,
          updatedAt: new Date('2026-01-03T00:00:00Z'),
        },
      ]);

      const notifications = await orderService.getNotifications(
        'employee-1',
        'EMPLOYEE',
        'es',
      );

      expect(productService.getLowStock).toHaveBeenCalledWith('es');
      expect(notifications).toEqual([
        {
          id: 'product-1',
          type: 'LOW_STOCK',
          productId: 'product-1',
          productName: 'Tourmaline Pendant',
          stock: 5,
          minStock: 15,
          createdAt: '2026-01-03T00:00:00.000Z',
        },
      ]);
      expect(
        appointmentService.createReminderNotificationsForCustomer,
      ).not.toHaveBeenCalled();
    });

    test('shows every low-stock alert and pending return to staff', async () => {
      vi.mocked(orderRepository.findPendingReturnRequests).mockResolvedValue([
        {
          id: 'return-1',
          orderId: 'order-1',
          requesterId: 'user-1',
          reviewedById: null,
          status: 'REQUESTED',
          reason: 'It arrived broken',
          reviewedAt: null,
          customerName: 'Casey Customer',
          customerEmail: 'casey@example.com',
          createdAt: new Date('2025-01-01T00:00:00Z'),
          updatedAt: new Date('2025-01-01T00:00:00Z'),
        },
      ]);
      vi.mocked(productService.getLowStock).mockResolvedValue(
        Array.from({ length: 25 }, (_, index) => ({
          id: `product-${index}`,
          name: `Product ${index}`,
          stock: 1,
          minStock: 5,
          updatedAt: new Date('2026-01-03T00:00:00Z'),
        })),
      );

      const notifications = await orderService.getNotifications(
        'admin-1',
        'ADMIN',
        'en',
      );

      expect(notifications).toHaveLength(26);
      expect(notifications.at(-1)?.type).toBe('RETURN_REQUEST');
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
      const newOrder: CreateOrderInput = {
        userId: 'user-1',
        paymentMethod: 'CARD',
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
        shippingAddress: '1 Main Street',
        shippingCity: 'Miami',
        shippingState: 'FL',
        shippingZipCode: '33101',
        notes: null,
        totalCents: 1000,
        items: [
          {
            productId: 'product-1',
            productName: 'Tourmaline Pendant',
            productDescription: 'A pendant',
            productImageBase64: null,
            customBlendEssenceIds: null,
            quantity: 1,
            priceCents: 1000,
          },
        ],
      };

      const result = await orderService.create(newOrder);

      expect(result).toEqual(created);
      expect(orderRepository.create).toHaveBeenCalledWith(newOrder);
    });
  });

  describe('getDelivery', () => {
    test('returns the delivery details of the order', async () => {
      const delivery: OrderDelivery = {
        id: 'order-1',
        paymentMethod: 'PHYSICAL',
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
        shippingAddress: '1 Main Street',
        shippingCity: 'Miami',
        shippingState: 'FL',
        shippingZipCode: '33101',
        notes: 'Ring twice',
      };
      vi.mocked(orderRepository.findDelivery).mockResolvedValue(delivery);

      expect(await orderService.getDelivery('order-1')).toEqual(delivery);
    });

    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findDelivery).mockResolvedValue(undefined);

      await expect(orderService.getDelivery('missing')).rejects.toThrow(
        OrderNotFoundError,
      );
    });
  });

  describe('updateCardDelivery', () => {
    const checkout: Checkout = {
      name: 'Customer',
      email: 'customer@example.com',
      address: '2 Second Street',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      orderNotes: '  Leave it at the door  ',
    };

    test('saves the latest details of the own order', async () => {
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue({
        ...buildOrder(),
      });

      await orderService.updateCardDelivery('order-1', 'user-1', checkout);

      expect(orderRepository.updateCardDelivery).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
        deliveryDetails: {
          customerName: 'Customer',
          customerEmail: 'customer@example.com',
          shippingAddress: '2 Second Street',
          shippingCity: 'Austin',
          shippingState: 'TX',
          shippingZipCode: '78701',
          notes: 'Leave it at the door',
        },
      });
    });

    test('stores blank notes as no notes', async () => {
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue({
        ...buildOrder(),
      });

      await orderService.updateCardDelivery('order-1', 'user-1', {
        ...checkout,
        orderNotes: '   ',
      });

      expect(orderRepository.updateCardDelivery).toHaveBeenCalledWith(
        expect.objectContaining({
          deliveryDetails: expect.objectContaining({ notes: null }),
        }),
      );
    });

    test('hides the order of another customer', async () => {
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue(
        undefined,
      );
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.updateCardDelivery('order-1', 'user-2', checkout),
      ).rejects.toThrow(OrderNotFoundError);
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-2',
      });
    });

    test('rejects an order that is no longer waiting for its payment', async () => {
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue(
        undefined,
      );
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );

      await expect(
        orderService.updateCardDelivery('order-1', 'user-1', checkout),
      ).rejects.toThrow(OrderAlreadyProcessedError);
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
    test('ships a paid order', async () => {
      const shippedOrder = buildOrderWithItems({ status: 'SHIPPED' });
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(
        buildOrder({ status: 'SHIPPED' }),
      );
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PAID' }))
        .mockResolvedValueOnce(shippedOrder);

      const result = await orderService.updateStatus('order-1', {
        status: 'SHIPPED',
      });

      expect(result).toEqual(shippedOrder);
      expect(orderRepository.updateStatus).toHaveBeenCalledWith({
        id: 'order-1',
        currentStatus: 'PAID',
        status: 'SHIPPED',
      });
      expect(orderRepository.executePaymentTransaction).not.toHaveBeenCalled();
    });

    test.each<PaymentMethod | null>(['CARD', 'PAYPAL', 'PHYSICAL', null])(
      'processes the payment when marking a pending order paid by %s',
      async (paymentMethod) => {
        const paidOrder = buildOrderWithItems({ status: 'PAID' });
        vi.mocked(orderRepository.findWithItems)
          .mockResolvedValueOnce(buildOrderWithItems({ paymentMethod }))
          .mockResolvedValueOnce(buildOrderWithItems({ paymentMethod }))
          .mockResolvedValueOnce(paidOrder);
        vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
          'paid',
        );

        const result = await orderService.updateStatus('order-1', {
          status: 'PAID',
        });

        expect(result).toEqual(paidOrder);
        expect(orderRepository.executePaymentTransaction).toHaveBeenCalledWith(
          'order-1',
        );
        expect(orderRepository.updateStatus).not.toHaveBeenCalled();
      },
    );

    test('cancels a pending order reserved for a physical payment', async () => {
      const cancelledOrder = buildOrderWithItems({ status: 'CANCELLED' });
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(
          buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
        )
        .mockResolvedValueOnce(cancelledOrder);
      vi.mocked(orderRepository.cancelReservation).mockResolvedValue(
        buildOrder({ status: 'CANCELLED' }),
      );

      const result = await orderService.updateStatus('order-1', {
        status: 'CANCELLED',
      });

      expect(result).toEqual(cancelledOrder);
      expect(orderRepository.cancelReservation).toHaveBeenCalledWith('order-1');
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
    });

    test.each<{
      from: OrderStatus;
      paymentMethod: PaymentMethod | null;
      to: OrderEditableStatus;
    }>([
      { from: 'PENDING', paymentMethod: 'CARD', to: 'SHIPPED' },
      { from: 'PENDING', paymentMethod: 'PHYSICAL', to: 'SHIPPED' },
      { from: 'PENDING', paymentMethod: 'CARD', to: 'CANCELLED' },
      { from: 'PENDING', paymentMethod: 'PAYPAL', to: 'CANCELLED' },
      { from: 'PENDING', paymentMethod: null, to: 'CANCELLED' },
      { from: 'PAID', paymentMethod: 'PHYSICAL', to: 'CANCELLED' },
      { from: 'SHIPPED', paymentMethod: 'CARD', to: 'PAID' },
      { from: 'RETURNED', paymentMethod: 'CARD', to: 'PAID' },
      { from: 'CANCELLED', paymentMethod: 'PHYSICAL', to: 'PAID' },
    ])(
      'rejects moving a $paymentMethod order from $from to $to',
      async ({ from, paymentMethod, to }) => {
        vi.mocked(orderRepository.findWithItems).mockResolvedValue(
          buildOrderWithItems({ status: from, paymentMethod }),
        );

        await expect(
          orderService.updateStatus('order-1', { status: to }),
        ).rejects.toThrow(OrderStatusTransitionError);
        expect(
          orderRepository.executePaymentTransaction,
        ).not.toHaveBeenCalled();
        expect(orderRepository.updateStatus).not.toHaveBeenCalled();
        expect(orderRepository.cancelReservation).not.toHaveBeenCalled();
      },
    );

    test('changes nothing when the order already has the status', async () => {
      const shippedOrder = buildOrderWithItems({ status: 'SHIPPED' });
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(shippedOrder);

      const result = await orderService.updateStatus('order-1', {
        status: 'SHIPPED',
      });

      expect(result).toEqual(shippedOrder);
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
    });

    test('reports that a colleague cancelled the order while it was marked paid', async () => {
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(
          buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
        )
        .mockResolvedValueOnce(
          buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
        )
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'CANCELLED' }));
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'already-processed',
      );

      await expect(
        orderService.updateStatus('order-1', { status: 'PAID' }),
      ).rejects.toThrow(OrderStatusTransitionError);
    });

    test('reports that a colleague marked the order paid while it was cancelled', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
      );
      vi.mocked(orderRepository.cancelReservation).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('order-1', { status: 'CANCELLED' }),
      ).rejects.toThrow(OrderStatusTransitionError);
    });

    test('reports that the order was returned while it was marked shipped', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('order-1', { status: 'SHIPPED' }),
      ).rejects.toThrow(OrderStatusTransitionError);
    });

    test('does not mark a pending order paid when it is out of stock', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PENDING' }),
      );
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'insufficient-stock',
      );

      await expect(
        orderService.updateStatus('order-1', { status: 'PAID' }),
      ).rejects.toThrow(InsufficientStockError);
    });

    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('missing', { status: 'SHIPPED' }),
      ).rejects.toThrow(OrderNotFoundError);
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
    });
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
    const emailData: OrderConfirmationEmailData = {
      orderId: 'order-1',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      items: [{ name: 'Tourmaline Pendant', priceCents: 2125, quantity: 2 }],
      totalCents: 4250,
      shippingAddress: {
        address: '1 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
      },
      locale: 'es',
    };

    test('sends the confirmation email with the expected payload', async () => {
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });

      await orderService.sendOrderConfirmationEmail(emailData);

      expect(sendEmail).toHaveBeenCalledTimes(1);
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['john@example.com'],
          subject: 'es subject #order-1',
          idempotencyKey: 'order-confirmation/order-1',
        }),
      );
      expect(OrderConfirmationEmail).toHaveBeenCalledWith(
        expect.objectContaining({ locale: 'es' }),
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
