import { beforeEach, describe, expect, test, vi } from 'vitest';

import { activityService } from '@/features/activity/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import { orderRepository } from '@/features/orders/repository';
import type { Order, OrderStatus } from '@/features/orders/schema';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';
import type { OrderRefund } from '@/features/refunds/types';

import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
} from './errors';
import { returnRepository } from './repository';
import { returnService } from './service';
import type {
  CreateReturnRequestInput,
  CreateReturnRequestResult,
  OrderReturnRequest,
} from './types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('@/features/orders/repository', () => ({
  orderRepository: { findWithItems: vi.fn() },
}));
vi.mock('./repository', () => ({
  returnRepository: {
    findByRequester: vi.fn(),
    findPending: vi.fn(),
    findByOrder: vi.fn(),
    findItems: vi.fn(),
    findRequestedRefundItems: vi.fn(),
    findReturnedUnits: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    resolve: vi.fn(),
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
  paypalOrderId: null,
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

describe('ReturnService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(refundService.getByOrder).mockResolvedValue([]);
    vi.mocked(returnRepository.findRequestedRefundItems).mockResolvedValue([]);
    vi.mocked(productService.getNames).mockResolvedValue([]);
    vi.mocked(returnRepository.findItems).mockResolvedValue([]);
  });

  describe('return requests for the notices', () => {
    test('adds the translated products and the units to the requests of a customer', async () => {
      vi.mocked(returnRepository.findByRequester).mockResolvedValue([
        {
          ...returnRequest,
          customerName: 'Casey',
          customerEmail: 'casey@example.com',
        },
      ]);
      vi.mocked(returnRepository.findItems).mockResolvedValue([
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
        returnService.getForUser('user-1', 'es'),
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
      expect(returnRepository.findByRequester).toHaveBeenCalledWith('user-1');
      expect(productService.getNames).toHaveBeenCalledWith(['essence-1'], 'es');
    });

    test('adds the money that approving a return gives back', async () => {
      const customer = {
        customerName: 'Casey',
        customerEmail: 'casey@example.com',
      };
      vi.mocked(returnRepository.findPending).mockResolvedValue([
        { ...returnRequest, ...customer },
        { ...returnRequest, ...customer, id: 'exchange-1', type: 'EXCHANGE' },
      ]);
      vi.mocked(returnRepository.findRequestedRefundItems).mockResolvedValue([
        {
          returnRequestId: 'return-1',
          orderTotalCents: 4505,
          priceCents: 2125,
          quantity: 2,
          returnedUnits: 0,
          requestedUnits: 1,
        },
      ]);

      await expect(returnService.getPending('es')).resolves.toMatchObject([
        { id: 'return-1', refundCents: 2253 },
        { id: 'exchange-1', refundCents: null },
      ]);
      expect(returnRepository.findRequestedRefundItems).toHaveBeenCalledWith([
        'return-1',
      ]);
    });
  });

  describe('getByOrder', () => {
    const buildLocalizedOrder = (status: OrderStatus) => ({
      ...buildOrder({ status }),
      items: buildOrderWithItems().items.map((item) => ({
        ...item,
        essenceNames: null,
      })),
    });

    test('offers only the units that were not returned yet', async () => {
      vi.mocked(returnRepository.findByOrder).mockResolvedValue([
        { ...returnRequest, status: 'APPROVED' },
      ]);
      vi.mocked(returnRepository.findReturnedUnits).mockResolvedValue(
        new Map([['item-1', 1]]),
      );

      const { requests, returnableItems } = await returnService.getByOrder(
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
        vi.mocked(returnRepository.findByOrder).mockResolvedValue(requests);
        vi.mocked(returnRepository.findReturnedUnits).mockResolvedValue(
          new Map([['item-1', returnedUnits]]),
        );

        const { returnableItems } = await returnService.getByOrder(
          buildLocalizedOrder(status),
          'es',
        );

        expect(returnableItems).toEqual([]);
      },
    );
  });

  describe('create', () => {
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
      vi.mocked(returnRepository.create).mockResolvedValue({
        outcome: 'created',
        returnRequest,
      });

      const result = await returnService.create(newRequest);

      expect(result).toEqual(returnRequest);
      expect(returnRepository.create).toHaveBeenCalledWith(newRequest);
      expect(orderRepository.findWithItems).toHaveBeenCalledWith({
        id: 'order-1',
        userId: 'user-1',
      });
    });

    test('hides the order of another customer', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(undefined);

      await expect(returnService.create(newRequest)).rejects.toThrow(
        OrderNotFoundError,
      );
      expect(returnRepository.create).not.toHaveBeenCalled();
    });

    test.each<[CreateReturnRequestResult, new () => Error]>([
      [{ outcome: 'not-allowed' }, ReturnRequestNotAllowedError],
      [{ outcome: 'already-requested' }, ReturnRequestAlreadyExistsError],
      [{ outcome: 'quantity-exceeded' }, ReturnQuantityExceededError],
    ])('explains why the request was refused: %o', async (creation, error) => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(returnRepository.create).mockResolvedValue(creation);

      await expect(returnService.create(newRequest)).rejects.toThrow(error);
    });
  });

  describe('getOrderDetails', () => {
    test('adds the return requests to the order', async () => {
      vi.mocked(orderRepository.findWithItems).mockResolvedValue(
        buildOrderWithItems({ status: 'PAID' }),
      );
      vi.mocked(returnRepository.findByOrder).mockResolvedValue([
        { ...returnRequest, status: 'APPROVED' },
      ]);
      vi.mocked(returnRepository.findReturnedUnits).mockResolvedValue(
        new Map(),
      );

      const details = await returnService.getOrderDetails('order-1', 'es');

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
      vi.mocked(returnRepository.findByOrder).mockResolvedValue([]);
      vi.mocked(returnRepository.findReturnedUnits).mockResolvedValue(
        new Map(),
      );
      vi.mocked(refundService.getByOrder).mockResolvedValue([refund]);

      const { refunds } = await returnService.getOrderDetails(
        'order-1',
        'es',
        userId,
      );

      expect(refunds).toEqual([{ ...refund, failureReason: reason }]);
    });
  });

  describe('resolve', () => {
    const approve = () =>
      returnService.resolve('return-1', 'employee-1', {
        status: 'APPROVED',
      });

    test('sends the refund of an approved return', async () => {
      vi.mocked(returnRepository.resolve).mockResolvedValue({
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
      vi.mocked(returnRepository.resolve).mockResolvedValue({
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
        vi.mocked(returnRepository.resolve).mockResolvedValue(undefined);
        vi.mocked(returnRepository.findById).mockResolvedValue(existingRequest);

        await expect(approve()).rejects.toThrow(error);
        expect(refundService.send).not.toHaveBeenCalled();
      },
    );
  });
});
