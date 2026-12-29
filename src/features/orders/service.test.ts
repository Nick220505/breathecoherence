import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { OrderConfirmationEmail } from '@/components/email-templates/order-confirmation-email';
import { activityService } from '@/features/activity/service';
import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import { InsufficientStockError } from '@/features/products/errors';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';
import type { OrderRefund } from '@/features/refunds/types';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { requestLimitService } from '@/features/request-limits/service';
import { taxService } from '@/features/taxes/service';
import { userService } from '@/features/users/service';
import { isRepeatedEmail, sendEmail } from '@/lib/email';

import { MAX_RESERVED_UNITS } from './constants';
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
import { orderRepository } from './repository';
import type { Order, OrderStatus, PaymentMethod } from './schema';
import { orderService } from './service';
import type {
  CreateOrderInput,
  CreateReturnRequestInput,
  CreateReturnRequestResult,
  OrderConfirmationEmailData,
  OrderReturnRequest,
  OrderStatusCount,
  OrderWithItemsAndProducts,
  OrderWithUser,
} from './types';
import type { Checkout, OrderEditableStatus } from './validators';

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('./repository', () => ({
  orderRepository: {
    findMany: vi.fn(),
    countByStatus: vi.fn(),
    count: vi.fn(),
    findReturnRequestsForUser: vi.fn(),
    findPendingReturnRequests: vi.fn(),
    findWithItems: vi.fn(),
    findUnfulfilledPayments: vi.fn(),
    findExpiredReservationIds: vi.fn(),
    findMissingConfirmationIds: vi.fn(),
    findReturnRequestItems: vi.fn(),
    findReturnRequestsByOrder: vi.fn(),
    findReturnedUnits: vi.fn(),
    findRequestedRefundItems: vi.fn(),
    findReturnRequestById: vi.fn(),
    recordPaymentWithoutStock: vi.fn(),
    recordConfirmationEmail: vi.fn(),
    create: vi.fn(),
    createReturnRequest: vi.fn(),
    updateStatus: vi.fn(),
    updateCardDelivery: vi.fn(),
    cancelReservation: vi.fn(),
    findAbandoned: vi.fn(),
    findPaidPendingIds: vi.fn(),
    updatePayPalOrderId: vi.fn(),
    cancelAbandoned: vi.fn(),
    cancelUnfulfilledPayment: vi.fn(),
    resolveReturnRequest: vi.fn(),
    executePaymentTransaction: vi.fn(),
  },
}));
vi.mock('@/lib/email');
vi.mock('@/features/users/service', () => ({
  userService: { getLocale: vi.fn() },
}));
vi.mock('@/features/products/service', () => ({
  productService: {
    getNames: vi.fn(),
  },
}));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: vi.fn() },
}));
vi.mock('@/features/taxes/service', () => ({
  taxService: { calculate: vi.fn() },
}));
vi.mock('@/features/refunds/service', () => ({
  refundService: { getByOrder: vi.fn(), send: vi.fn() },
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
  stateTaxCents: null,
  countyTaxCents: null,
  taxCounty: null,
  paymentMethod: null,
  paypalOrderId: null,
  customerName: null,
  customerEmail: null,
  shippingAddress: null,
  shippingCity: null,
  shippingState: null,
  shippingZipCode: null,
  notes: null,
  reservedUntil: null,
  paidWithoutStockAt: null,
  confirmationEmailSentAt: null,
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
      base: null,
      quantity: 2,
      priceCents: 2125,
      taxCents: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        priceCents: 2125,
        imageUrl: null,
        categoryId: 'category-1',
      },
    },
  ],
  ...overrides,
});

const returnRequest: OrderReturnRequest = {
  id: 'return-1',
  orderId: 'order-1',
  requesterId: 'user-1',
  type: 'RETURN',
  reason: 'The item arrived damaged',
  status: 'REQUESTED',
  reviewedById: null,
  reviewedAt: null,
  createdAt: new Date('2026-01-02T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
};

const refund: OrderRefund = {
  id: 'refund-1',
  orderId: 'order-1',
  amountCents: 2253,
  status: 'FAILED',
  failureReason: 'The card was closed',
  createdAt: new Date('2026-01-03T00:00:00Z'),
  provider: 'STRIPE',
  isSent: false,
};

describe('OrderService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(refundService.getByOrder).mockResolvedValue([]);
    vi.mocked(orderRepository.findRequestedRefundItems).mockResolvedValue([]);
    vi.mocked(productService.getNames).mockResolvedValue([]);
    vi.mocked(orderRepository.findReturnRequestItems).mockResolvedValue([]);
  });

  describe('getAll', () => {
    test('passes the filters through to the repository', async () => {
      const summaries: OrderWithUser[] = [
        {
          id: 'order-1',
          totalCents: 4250,
          status: 'PAID',
          paymentMethod: 'CARD',
          paidWithoutStockAt: null,
          createdAt: new Date(),
          user: 'john@example.com',
          itemCount: 2,
          returnedUnits: 0,
          exchangedUnits: 0,
          hasOpenReturnRequest: false,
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

  test('getPage loads only the orders of that page', async () => {
    vi.mocked(orderRepository.count).mockResolvedValue(51);
    vi.mocked(orderRepository.findMany).mockResolvedValue([]);

    await expect(orderService.getPage(2)).resolves.toEqual({
      items: [],
      page: 2,
      pageCount: 2,
    });
    expect(orderRepository.findMany).toHaveBeenCalledWith({
      limit: 50,
      offset: 50,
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

  describe('getCount', () => {
    test('returns the repository count', async () => {
      vi.mocked(orderRepository.count).mockResolvedValue(7);

      expect(await orderService.getCount()).toBe(7);
    });
  });

  describe('return requests for the notices', () => {
    test('adds the translated products and the units to the requests of a customer', async () => {
      vi.mocked(orderRepository.findReturnRequestsForUser).mockResolvedValue([
        {
          ...returnRequest,
          customerName: 'Casey',
          customerEmail: 'casey@example.com',
        },
      ]);
      vi.mocked(orderRepository.findReturnRequestItems).mockResolvedValue([
        {
          returnRequestId: 'return-1',
          productId: 'essence-1',
          productName: 'Olive',
          customBlendEssenceIds: null,
          base: 'water',
          quantity: 2,
        },
      ]);
      vi.mocked(productService.getNames).mockResolvedValue([
        { id: 'essence-1', name: 'Olivo', defaultName: 'Olive' },
      ]);

      await expect(
        orderService.getReturnRequestsForUser('user-1', 'es'),
      ).resolves.toMatchObject([
        {
          id: 'return-1',
          items: [
            {
              productName: 'Olivo',
              essenceNames: null,
              base: 'water',
              quantity: 2,
            },
          ],
        },
      ]);
      expect(orderRepository.findReturnRequestsForUser).toHaveBeenCalledWith(
        'user-1',
      );
      expect(productService.getNames).toHaveBeenCalledWith(['essence-1'], 'es');
    });

    test('adds the money that approving a return gives back', async () => {
      const customer = {
        customerName: 'Casey',
        customerEmail: 'casey@example.com',
      };
      vi.mocked(orderRepository.findPendingReturnRequests).mockResolvedValue([
        { ...returnRequest, ...customer },
        { ...returnRequest, ...customer, id: 'exchange-1', type: 'EXCHANGE' },
      ]);
      vi.mocked(orderRepository.findRequestedRefundItems).mockResolvedValue([
        {
          returnRequestId: 'return-1',
          orderTotalCents: 4505,
          priceCents: 2125,
          quantity: 2,
          returnedUnits: 0,
          requestedUnits: 1,
        },
      ]);

      await expect(
        orderService.getPendingReturnRequests('es'),
      ).resolves.toMatchObject([
        { id: 'return-1', refundCents: 2253 },
        { id: 'exchange-1', refundCents: null },
      ]);
      expect(orderRepository.findRequestedRefundItems).toHaveBeenCalledWith([
        'return-1',
      ]);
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
    afterEach(() => {
      vi.useRealTimers();
    });

    test.each([
      { paymentMethod: 'PHYSICAL' as const, reservedUntil: '2027-01-06' },
      { paymentMethod: 'CARD' as const, reservedUntil: null },
      { paymentMethod: 'PAYPAL' as const, reservedUntil: null },
    ])(
      'holds a $paymentMethod order until $reservedUntil',
      async ({ paymentMethod, reservedUntil }) => {
        vi.useFakeTimers({ now: new Date('2026-12-31T04:30:00Z') });
        vi.mocked(orderRepository.create).mockResolvedValue(buildOrder());

        await orderService.create({ paymentMethod, items: [] } as never);

        expect(orderRepository.create).toHaveBeenCalledWith({
          paymentMethod,
          items: [],
          reservedUntil,
        });
      },
    );

    test('explains that the customer has too many open reservations', async () => {
      vi.mocked(orderRepository.create).mockResolvedValue(
        'too-many-reservations',
      );

      await expect(
        orderService.create({ paymentMethod: 'PHYSICAL', items: [] } as never),
      ).rejects.toThrow(TooManyReservationsError);
    });

    test('limits the units of a reservation but not of an online payment', async () => {
      vi.mocked(orderRepository.create).mockResolvedValue(buildOrder());
      const items = [{ quantity: MAX_RESERVED_UNITS }, { quantity: 1 }];

      await expect(
        orderService.create({ paymentMethod: 'PHYSICAL', items } as never),
      ).rejects.toThrow(ReservationTooLargeError);
      expect(orderRepository.create).not.toHaveBeenCalled();

      await orderService.create({ paymentMethod: 'CARD', items } as never);
      expect(orderRepository.create).toHaveBeenCalledOnce();
    });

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
        stateTaxCents: 120,
        countyTaxCents: 20,
        taxCounty: 'Miami-Dade',
        items: [
          {
            productId: 'product-1',
            productName: 'Tourmaline Pendant',
            productDescription: 'A pendant',
            productImageBase64: null,
            customBlendEssenceIds: null,
            base: null,
            quantity: 1,
            priceCents: 1000,
            taxCents: 140,
          },
        ],
      };

      const result = await orderService.create(newOrder);

      expect(result).toEqual(created);
      expect(orderRepository.create).toHaveBeenCalledWith({
        ...newOrder,
        reservedUntil: null,
      });
    });
  });

  describe('getLocalizedById', () => {
    const buildItem = (
      overrides: Partial<OrderWithItemsAndProducts['items'][0]>,
    ) => ({
      ...buildOrderWithItems().items[0],
      ...overrides,
    });

    test('names the products and the essences in the language of the customer', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({
          items: [
            buildItem({ productId: 'essence-1', productName: 'Olive' }),
            buildItem({
              productId: null,
              productName: 'Custom Blend (Olive, Aspen)',
              customBlendEssenceIds: ['essence-2', 'essence-1'],
            }),
          ],
        }),
      );
      vi.mocked(productService.getNames).mockResolvedValue([
        { id: 'essence-1', name: 'Olivo', defaultName: 'Olive' },
        { id: 'essence-2', name: 'Álamo', defaultName: 'Aspen' },
      ]);

      const { items } = await orderService.getLocalizedById(
        'order-1',
        'es',
        'user-1',
      );

      expect(items).toMatchObject([
        { productName: 'Olivo', essenceNames: null },
        { essenceNames: ['Álamo', 'Olivo'] },
      ]);
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
      });
    });

    test('keeps the names of the purchase when there is no translation', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({
          items: [
            buildItem({ productId: 'essence-1', productName: 'Olive' }),
            buildItem({
              productId: null,
              productName: 'Custom Blend (Olive, Deleted)',
              customBlendEssenceIds: ['essence-1', 'deleted'],
            }),
          ],
        }),
      );
      vi.mocked(productService.getNames).mockResolvedValue([
        { id: 'essence-1', name: 'Olive Leaf', defaultName: 'Olive Leaf' },
      ]);

      const { items } = await orderService.getLocalizedById('order-1', 'en');

      expect(items).toMatchObject([
        { productName: 'Olive', essenceNames: null },
        { productName: 'Custom Blend (Olive, Deleted)', essenceNames: null },
      ]);
    });
  });

  describe('getReturns', () => {
    const buildLocalizedOrder = (status: OrderStatus) => ({
      ...buildOrder({ status }),
      items: buildOrderWithItems().items.map((item) => ({
        ...item,
        essenceNames: null,
      })),
    });

    test('offers only the units that were not returned yet', async () => {
      vi.mocked(orderRepository.findReturnRequestsByOrder).mockResolvedValue([
        { ...returnRequest, status: 'APPROVED' },
      ]);
      vi.mocked(orderRepository.findReturnedUnits).mockResolvedValue(
        new Map([['item-1', 1]]),
      );

      const { requests, returnableItems } = await orderService.getReturns(
        buildLocalizedOrder('SHIPPED'),
        'es',
      );

      expect(requests).toMatchObject([{ status: 'APPROVED', items: [] }]);
      expect(returnableItems).toEqual([
        {
          orderItemId: 'item-1',
          productName: 'Tourmaline Pendant',
          essenceNames: null,
          base: null,
          availableQuantity: 1,
        },
      ]);
    });

    test.each<{
      name: string;
      status: OrderStatus;
      requests: OrderReturnRequest[];
      returnedUnits: number;
    }>([
      {
        name: 'an unpaid order',
        status: 'PENDING',
        requests: [],
        returnedUnits: 0,
      },
      {
        name: 'an order with a request waiting for review',
        status: 'PAID',
        requests: [returnRequest],
        returnedUnits: 0,
      },
      {
        name: 'an order without units left',
        status: 'PAID',
        requests: [],
        returnedUnits: 2,
      },
    ])(
      'offers nothing for $name',
      async ({ status, requests, returnedUnits }) => {
        vi.mocked(orderRepository.findReturnRequestsByOrder).mockResolvedValue(
          requests,
        );
        vi.mocked(orderRepository.findReturnedUnits).mockResolvedValue(
          new Map([['item-1', returnedUnits]]),
        );

        const { returnableItems } = await orderService.getReturns(
          buildLocalizedOrder(status),
          'es',
        );

        expect(returnableItems).toEqual([]);
      },
    );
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

    beforeEach(() => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems(),
      );
      vi.mocked(taxService.calculate)
        .mockReset()
        .mockResolvedValue({
          stateTaxCents: 0,
          countyTaxCents: 0,
          taxCounty: null,
          itemTaxCents: [0],
        });
    });

    test('does not calculate the tax over the limit', async () => {
      vi.mocked(requestLimitService.enforce).mockRejectedValueOnce(
        new TooManyRequestsError(),
      );

      await expect(
        orderService.updateCardDelivery('order-1', 'user-1', checkout),
      ).rejects.toThrow(TooManyRequestsError);
      expect(requestLimitService.enforce).toHaveBeenCalledWith(
        'tax-calculation',
        'user-1',
      );
      expect(taxService.calculate).not.toHaveBeenCalled();
    });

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
        taxCounty: null,
      });
    });

    test('saves the new county when the total stays the same', async () => {
      vi.mocked(taxService.calculate).mockResolvedValue({
        stateTaxCents: 240,
        countyTaxCents: 40,
        taxCounty: 'Hillsborough',
        itemTaxCents: [280],
      });
      const order = buildOrderWithItems();
      vi.mocked(orderRepository.findWithItems).mockResolvedValue({
        ...order,
        totalCents: order.totalCents + 280,
        taxCounty: 'Miami-Dade',
      });
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue({
        ...buildOrder(),
      });

      await orderService.updateCardDelivery('order-1', 'user-1', checkout);

      expect(orderRepository.updateCardDelivery).toHaveBeenCalledWith(
        expect.objectContaining({ taxCounty: 'Hillsborough' }),
      );
    });

    test('does not calculate the tax again for the same address', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue({
        ...buildOrderWithItems(),
        shippingAddress: checkout.address,
        shippingCity: checkout.city,
        shippingState: checkout.state,
        shippingZipCode: checkout.postalCode,
        taxCounty: 'Miami-Dade',
      });
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue({
        ...buildOrder(),
      });

      await orderService.updateCardDelivery('order-1', 'user-1', checkout);

      expect(taxService.calculate).not.toHaveBeenCalled();
      expect(orderRepository.updateCardDelivery).toHaveBeenCalledWith(
        expect.objectContaining({ taxCounty: 'Miami-Dade' }),
      );
    });

    test('keeps the address when the new state changes the tax', async () => {
      vi.mocked(taxService.calculate).mockResolvedValue({
        stateTaxCents: 240,
        countyTaxCents: 40,
        taxCounty: 'Miami-Dade',
        itemTaxCents: [280],
      });

      await expect(
        orderService.updateCardDelivery('order-1', 'user-1', {
          ...checkout,
          state: 'FL',
        }),
      ).rejects.toThrow(CheckoutTotalChangedError);
      expect(orderRepository.updateCardDelivery).not.toHaveBeenCalled();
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

    test('tells apart an order that was cancelled', async () => {
      vi.mocked(orderRepository.updateCardDelivery).mockResolvedValue(
        undefined,
      );
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'CANCELLED' }),
      );

      await expect(
        orderService.updateCardDelivery('order-1', 'user-1', checkout),
      ).rejects.toThrow(OrderCancelledError);
    });
  });

  describe('createReturnRequest', () => {
    const newRequest: CreateReturnRequestInput = {
      orderId: 'order-1',
      requesterId: 'user-1',
      type: 'EXCHANGE',
      reason: 'The item arrived damaged',
      items: [{ orderItemId: 'item-1', quantity: 1 }],
    };

    test('creates a request for the order owner', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue({
        outcome: 'created',
        returnRequest,
      });

      const result = await orderService.createReturnRequest(newRequest);

      expect(result).toEqual(returnRequest);
      expect(orderRepository.createReturnRequest).toHaveBeenCalledWith(
        newRequest,
      );
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
      });
    });

    test('hides the order of another customer', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.createReturnRequest(newRequest),
      ).rejects.toThrow(OrderNotFoundError);
      expect(orderRepository.createReturnRequest).not.toHaveBeenCalled();
    });

    test.each<[CreateReturnRequestResult, new () => Error]>([
      [{ outcome: 'not-allowed' }, ReturnRequestNotAllowedError],
      [{ outcome: 'already-requested' }, ReturnRequestAlreadyExistsError],
      [{ outcome: 'quantity-exceeded' }, ReturnQuantityExceededError],
    ])('explains why the request was refused: %o', async (creation, error) => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.createReturnRequest).mockResolvedValue(
        creation,
      );

      await expect(
        orderService.createReturnRequest(newRequest),
      ).rejects.toThrow(error);
    });
  });

  describe('confirmOnlinePayment', () => {
    test('returns the paid order', async () => {
      const paidOrder = buildOrderWithItems({ status: 'PAID' });
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(paidOrder);

      await expect(
        orderService.confirmOnlinePayment('order-1'),
      ).resolves.toEqual(paidOrder);
      expect(orderRepository.recordPaymentWithoutStock).not.toHaveBeenCalled();
    });

    test('records a payment received without stock', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ paymentMethod: 'CARD' }),
      );
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'insufficient-stock',
      );

      await expect(
        orderService.confirmOnlinePayment('order-1'),
      ).rejects.toThrow(InsufficientStockError);
      expect(orderRepository.recordPaymentWithoutStock).toHaveBeenCalledWith(
        'order-1',
      );
    });
  });

  describe('getDetailsById', () => {
    test('adds the return requests to the order', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.findReturnRequestsByOrder).mockResolvedValue([
        { ...returnRequest, status: 'APPROVED' },
      ]);
      vi.mocked(orderRepository.findReturnedUnits).mockResolvedValue(new Map());

      const details = await orderService.getDetailsById('order-1', 'es');

      expect(details.id).toBe('order-1');
      expect(details.returnRequests).toEqual([
        { ...returnRequest, status: 'APPROVED', items: [] },
      ]);
    });

    test.each([
      { reader: 'the staff', userId: undefined, reason: refund.failureReason },
      { reader: 'the customer', userId: 'user-1', reason: null },
    ])('shows $reader the refunds of the order', async ({ userId, reason }) => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.findReturnRequestsByOrder).mockResolvedValue(
        [],
      );
      vi.mocked(orderRepository.findReturnedUnits).mockResolvedValue(new Map());
      vi.mocked(refundService.getByOrder).mockResolvedValue([refund]);

      const { refunds } = await orderService.getDetailsById(
        'order-1',
        'es',
        userId,
      );

      expect(refunds).toEqual([{ ...refund, failureReason: reason }]);
    });
  });

  describe('resolveReturnRequest', () => {
    const approve = () =>
      orderService.resolveReturnRequest('return-1', 'employee-1', {
        status: 'APPROVED',
      });

    test('sends the refund of an approved return', async () => {
      vi.mocked(orderRepository.resolveReturnRequest).mockResolvedValue({
        ...returnRequest,
        status: 'APPROVED',
        refundId: 'refund-1',
      });
      vi.mocked(refundService.send).mockResolvedValue(refund);

      await expect(approve()).resolves.toEqual({
        ...returnRequest,
        status: 'APPROVED',
        refund,
      });
      expect(refundService.send).toHaveBeenCalledExactlyOnceWith('refund-1');
      expect(activityService.record).toHaveBeenCalledExactlyOnceWith({
        action: 'RETURN_REVIEWED',
        staffId: 'employee-1',
        entityId: 'order-1',
        newValue: 'APPROVED',
      });
    });

    test('sends no money when there is nothing to refund', async () => {
      vi.mocked(orderRepository.resolveReturnRequest).mockResolvedValue({
        ...returnRequest,
        type: 'EXCHANGE',
        status: 'APPROVED',
        refundId: null,
      });

      await expect(approve()).resolves.toMatchObject({ refund: null });
      expect(refundService.send).not.toHaveBeenCalled();
    });

    test.each([
      {
        existingRequest: returnRequest,
        error: ReturnRequestAlreadyResolvedError,
      },
      { existingRequest: undefined, error: ReturnRequestNotFoundError },
    ])(
      'sends no money when the request was not resolved',
      async ({ existingRequest, error }) => {
        vi.mocked(orderRepository.resolveReturnRequest).mockResolvedValue(
          undefined,
        );
        vi.mocked(orderRepository.findReturnRequestById).mockResolvedValue(
          existingRequest,
        );

        await expect(approve()).rejects.toThrow(error);
        expect(refundService.send).not.toHaveBeenCalled();
      },
    );
  });

  describe('updateStatus of a payment that arrived without stock', () => {
    const waitingOrder = buildOrderWithItems({
      paymentMethod: 'PAYPAL',
      paidWithoutStockAt: new Date('2026-01-02T00:00:00Z'),
    });
    const paidOrder = buildOrderWithItems({
      status: 'PAID',
      paymentMethod: 'PAYPAL',
      paidWithoutStockAt: new Date('2026-01-02T00:00:00Z'),
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
    });

    const markAsPaid = async (order: OrderWithItemsAndProducts) => {
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(order)
        .mockResolvedValueOnce(order)
        .mockResolvedValue(paidOrder);
      vi.mocked(orderRepository.executePaymentTransaction).mockResolvedValue(
        'paid',
      );
      vi.mocked(userService.getLocale).mockResolvedValue('es');
      const updatedOrder = await orderService.updateStatus(
        'order-1',
        {
          status: 'PAID',
        },
        'staff-1',
      );
      return updatedOrder;
    };

    test('sends the confirmation that was missing in the language of the customer', async () => {
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });

      await markAsPaid(waitingOrder);

      expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          to: ['john@example.com'],
          subject: 'es subject #order-1',
        }),
      );
      expect(orderRepository.recordConfirmationEmail).toHaveBeenCalledWith(
        'order-1',
      );
    });

    test('keeps the new status when the email fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(sendEmail).mockRejectedValue(new Error('offline'));

      await expect(markAsPaid(waitingOrder)).resolves.toEqual(paidOrder);
    });

    test('sends nothing for a normal payment at a physical location', async () => {
      await markAsPaid(buildOrderWithItems({ paymentMethod: 'PHYSICAL' }));

      expect(sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    test('records who changed the status', async () => {
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(buildOrder());
      vi.mocked(orderRepository.findWithItems).mockResolvedValueOnce(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'SHIPPED' }),
      );

      await orderService.updateStatus(
        'order-1',
        { status: 'SHIPPED' },
        'staff-1',
      );
      await orderService.updateStatus(
        'order-1',
        { status: 'SHIPPED' },
        'staff-1',
      );

      expect(activityService.record).toHaveBeenCalledExactlyOnceWith({
        action: 'ORDER_STATUS_CHANGED',
        staffId: 'staff-1',
        entityId: 'order-1',
        previousValue: 'PAID',
        newValue: 'SHIPPED',
      });
    });

    test('ships a paid order', async () => {
      const shippedOrder = buildOrderWithItems({ status: 'SHIPPED' });
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(
        buildOrder({ status: 'SHIPPED' }),
      );
      vi.mocked(orderRepository.findWithItems)
        .mockResolvedValueOnce(buildOrderWithItems({ status: 'PAID' }))
        .mockResolvedValueOnce(shippedOrder);

      const result = await orderService.updateStatus(
        'order-1',
        {
          status: 'SHIPPED',
        },
        'staff-1',
      );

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

        const result = await orderService.updateStatus(
          'order-1',
          {
            status: 'PAID',
          },
          'staff-1',
        );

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

      const result = await orderService.updateStatus(
        'order-1',
        {
          status: 'CANCELLED',
        },
        'staff-1',
      );

      expect(result).toEqual(cancelledOrder);
      expect(orderRepository.cancelReservation).toHaveBeenCalledWith('order-1');
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
    });

    test('refunds an order that was paid without stock when it is cancelled', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({
          paymentMethod: 'CARD',
          paidWithoutStockAt: new Date('2026-01-01T00:00:00Z'),
        }),
      );
      vi.mocked(orderRepository.cancelUnfulfilledPayment).mockResolvedValue({
        refundId: 'refund-1',
      });

      await orderService.updateStatus(
        'order-1',
        { status: 'CANCELLED' },
        'staff-1',
      );

      expect(refundService.send).toHaveBeenCalledExactlyOnceWith('refund-1');
      expect(orderRepository.updateStatus).not.toHaveBeenCalled();
      expect(orderRepository.cancelReservation).not.toHaveBeenCalled();
    });

    test('refunds nothing when a colleague changed the order first', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({
          paymentMethod: 'CARD',
          paidWithoutStockAt: new Date('2026-01-01T00:00:00Z'),
        }),
      );
      vi.mocked(orderRepository.cancelUnfulfilledPayment).mockResolvedValue(
        undefined,
      );

      await expect(
        orderService.updateStatus(
          'order-1',
          { status: 'CANCELLED' },
          'staff-1',
        ),
      ).rejects.toThrow(OrderStatusTransitionError);
      expect(refundService.send).not.toHaveBeenCalled();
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
          orderService.updateStatus('order-1', { status: to }, 'staff-1'),
        ).rejects.toThrow(OrderStatusTransitionError);
        expect(
          orderRepository.executePaymentTransaction,
        ).not.toHaveBeenCalled();
        expect(orderRepository.updateStatus).not.toHaveBeenCalled();
        expect(orderRepository.cancelReservation).not.toHaveBeenCalled();
        expect(activityService.record).not.toHaveBeenCalled();
      },
    );

    test('changes nothing when the order already has the status', async () => {
      const shippedOrder = buildOrderWithItems({ status: 'SHIPPED' });
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(shippedOrder);

      const result = await orderService.updateStatus(
        'order-1',
        {
          status: 'SHIPPED',
        },
        'staff-1',
      );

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
        orderService.updateStatus('order-1', { status: 'PAID' }, 'staff-1'),
      ).rejects.toThrow(OrderStatusTransitionError);
    });

    test('reports that a colleague marked the order paid while it was cancelled', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
      );
      vi.mocked(orderRepository.cancelReservation).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus(
          'order-1',
          { status: 'CANCELLED' },
          'staff-1',
        ),
      ).rejects.toThrow(OrderStatusTransitionError);
    });

    test('reports that the order was returned while it was marked shipped', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(orderRepository.updateStatus).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('order-1', { status: 'SHIPPED' }, 'staff-1'),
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
        orderService.updateStatus('order-1', { status: 'PAID' }, 'staff-1'),
      ).rejects.toThrow(InsufficientStockError);
    });

    test('throws OrderNotFoundError when the order does not exist', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(
        orderService.updateStatus('missing', { status: 'SHIPPED' }, 'staff-1'),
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
      shippingAddress: {
        address: '1 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
      },
      locale: 'es',
    };

    beforeEach(() => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ paymentMethod: 'PHYSICAL' }),
      );
    });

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
        expect.objectContaining({
          locale: 'es',
          paymentMethod: 'PHYSICAL',
          totalCents: 4250,
          items: [
            expect.objectContaining({
              productName: 'Tourmaline Pendant',
              quantity: 2,
              priceCents: 2125,
            }),
          ],
        }),
      );
      expect(orderRepository.recordConfirmationEmail).toHaveBeenCalledWith(
        'order-1',
      );
    });

    test('does not send the same confirmation twice', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({
          confirmationEmailSentAt: new Date('2026-01-01T00:00:00Z'),
        }),
      );

      await orderService.sendOrderConfirmationEmail(emailData);

      expect(sendEmail).not.toHaveBeenCalled();
    });

    test('leaves the email to the request that is already sending it', async () => {
      vi.mocked(sendEmail).mockRejectedValue(new Error('Already sent'));
      vi.mocked(isRepeatedEmail).mockReturnValueOnce(true);

      await orderService.sendOrderConfirmationEmail(emailData);

      expect(orderRepository.recordConfirmationEmail).not.toHaveBeenCalled();
    });

    test('wraps send failures in OrderEmailSendFailedError', async () => {
      vi.mocked(sendEmail).mockRejectedValue(new Error('Resend exploded'));

      await expect(
        orderService.sendOrderConfirmationEmail(emailData),
      ).rejects.toThrow(OrderEmailSendFailedError);
      expect(orderRepository.recordConfirmationEmail).not.toHaveBeenCalled();
    });
  });

  describe('scheduled jobs', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date('2026-12-31T04:30:00Z') });
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    test('cancels only the expired reservations that nobody paid meanwhile', async () => {
      vi.mocked(orderRepository.findExpiredReservationIds).mockResolvedValue([
        'order-1',
        'order-2',
      ]);
      vi.mocked(orderRepository.cancelReservation)
        .mockResolvedValueOnce(buildOrder({ status: 'CANCELLED' }))
        .mockResolvedValueOnce(undefined);

      await expect(orderService.cancelExpiredReservations()).resolves.toEqual({
        cancelledOrders: 1,
        failedOrders: 0,
      });
      expect(orderRepository.findExpiredReservationIds).toHaveBeenCalledWith(
        '2026-12-30',
      );
    });

    test('a reservation that fails does not stop the others', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      vi.mocked(orderRepository.findExpiredReservationIds).mockResolvedValue([
        'order-1',
        'order-2',
      ]);
      vi.mocked(orderRepository.cancelReservation)
        .mockRejectedValueOnce(new Error('Database down'))
        .mockResolvedValueOnce(buildOrder({ status: 'CANCELLED' }));

      await expect(orderService.cancelExpiredReservations()).resolves.toEqual({
        cancelledOrders: 1,
        failedOrders: 1,
      });
      expect(consoleError).toHaveBeenCalledOnce();
      consoleError.mockRestore();
    });

    test('finds the paid orders that are still pending', async () => {
      vi.mocked(orderRepository.findPaidPendingIds).mockResolvedValue([
        'order-1',
      ]);

      await expect(orderService.getPaidPendingIds()).resolves.toEqual([
        'order-1',
      ]);
    });

    test('links an order to the one of PayPal', async () => {
      await orderService.savePayPalOrderId('order-1', 'paypal-order-1');

      expect(
        orderRepository.updatePayPalOrderId,
      ).toHaveBeenCalledExactlyOnceWith({
        id: 'order-1',
        paypalOrderId: 'paypal-order-1',
      });
    });

    test('looks for the online orders that were not paid in a day', async () => {
      vi.mocked(orderRepository.findAbandoned).mockResolvedValue([
        {
          id: 'order-1',
          paymentMethod: 'CARD',
          paypalOrderId: null,
          createdAt: new Date('2026-12-29T12:00:00Z'),
        },
      ]);

      await expect(orderService.getAbandoned()).resolves.toEqual([
        {
          id: 'order-1',
          paymentMethod: 'CARD',
          paypalOrderId: null,
          createdAt: new Date('2026-12-29T12:00:00Z'),
        },
      ]);
      expect(orderRepository.findAbandoned).toHaveBeenCalledWith(
        new Date('2026-12-30T04:30:00Z'),
      );
    });

    test('tells whether an abandoned order was cancelled', async () => {
      vi.mocked(orderRepository.cancelAbandoned)
        .mockResolvedValueOnce(buildOrder({ status: 'CANCELLED' }))
        .mockResolvedValueOnce(undefined);

      await expect(orderService.cancelAbandoned('order-1')).resolves.toBe(true);
      await expect(orderService.cancelAbandoned('order-2')).resolves.toBe(
        false,
      );
    });

    test('keeps sending the missing confirmations when one of them fails', async () => {
      vi.mocked(orderRepository.findMissingConfirmationIds).mockResolvedValue([
        'order-1',
        'order-2',
      ]);
      vi.mocked(orderRepository.findWithItems).mockImplementation(({ id }) =>
        Promise.resolve(
          buildOrderWithItems({
            id,
            status: 'PAID',
            paymentMethod: 'PAYPAL',
            customerEmail: 'customer@example.com',
          }),
        ),
      );
      vi.mocked(userService.getLocale).mockResolvedValue('es');
      vi.mocked(sendEmail)
        .mockRejectedValueOnce(new Error('Resend exploded'))
        .mockResolvedValueOnce({ id: 'email-2' });

      await expect(orderService.sendMissingConfirmations()).resolves.toEqual({
        confirmationsSent: 1,
        confirmationsFailed: 1,
      });
      expect(orderRepository.findMissingConfirmationIds).toHaveBeenCalledWith({
        createdAfter: new Date('2026-12-24T04:30:00Z'),
        createdBefore: new Date('2026-12-31T04:15:00Z'),
      });
      expect(
        orderRepository.recordConfirmationEmail,
      ).toHaveBeenCalledExactlyOnceWith('order-2');
      expect(sendEmail).toHaveBeenLastCalledWith(
        expect.objectContaining({ subject: 'es subject #order-2' }),
      );
    });

    test('an order that cannot be read does not stop the other emails', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      vi.mocked(orderRepository.findMissingConfirmationIds).mockResolvedValue([
        'order-1',
        'order-2',
      ]);
      vi.mocked(orderRepository.findWithItems)
        .mockReset()
        .mockRejectedValueOnce(new Error('Database down'))
        .mockResolvedValue(
          buildOrderWithItems({
            id: 'order-2',
            status: 'PAID',
            paymentMethod: 'PAYPAL',
            customerEmail: 'customer@example.com',
          }),
        );
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-2' });

      await expect(orderService.sendMissingConfirmations()).resolves.toEqual({
        confirmationsSent: 1,
        confirmationsFailed: 1,
      });
      consoleError.mockRestore();
    });
  });
});
