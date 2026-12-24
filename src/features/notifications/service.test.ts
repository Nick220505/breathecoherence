import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import type { AppointmentNotification } from '@/features/appointments/types';
import { orderService } from '@/features/orders/service';
import type {
  OrderWithUser,
  PendingReturnRequest,
} from '@/features/orders/types';
import { productService } from '@/features/products/service';
import { refundService } from '@/features/refunds/service';

import { notificationService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { getNotificationsForUser: vi.fn() },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    getAll: vi.fn(),
    getReturnRequestsForUser: vi.fn(),
    getPendingReturnRequests: vi.fn(),
    getUnfulfilledPayments: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getLowStock: vi.fn() },
}));
vi.mock('@/features/refunds/service', () => ({
  refundService: { getUnfinished: vi.fn() },
}));

const appointmentNotification: AppointmentNotification = {
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-04',
  hour: 9,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Casey Customer',
  priceCents: 5_000,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const order: OrderWithUser = {
  id: 'order-1',
  totalCents: 4250,
  status: 'PAID',
  paymentMethod: 'CARD',
  paidWithoutStockAt: null,
  createdAt: new Date('2026-12-11T00:00:00Z'),
  user: 'casey@example.com',
  itemCount: 2,
  returnedUnits: 0,
  exchangedUnits: 0,
  hasOpenReturnRequest: false,
};

const returnRequest: PendingReturnRequest = {
  id: 'return-1',
  orderId: 'order-1',
  requesterId: 'user-1',
  type: 'RETURN',
  reason: 'The item arrived damaged',
  status: 'REQUESTED',
  reviewedById: null,
  reviewedAt: null,
  createdAt: new Date('2026-12-13T00:00:00Z'),
  updatedAt: new Date('2026-12-13T00:00:00Z'),
  customerName: 'Casey',
  customerEmail: 'casey@example.com',
  items: [
    { productName: 'Olivo', essenceNames: null, base: 'water', quantity: 2 },
  ],
  refundCents: 2253,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue([]);
  vi.mocked(orderService.getAll).mockResolvedValue([]);
  vi.mocked(orderService.getReturnRequestsForUser).mockResolvedValue([]);
  vi.mocked(orderService.getPendingReturnRequests).mockResolvedValue([]);
  vi.mocked(orderService.getUnfulfilledPayments).mockResolvedValue([]);
  vi.mocked(refundService.getUnfinished).mockResolvedValue([]);
  vi.mocked(productService.getLowStock).mockResolvedValue([]);
});

describe('notices of a customer', () => {
  test('joins orders, requests and appointments, the newest first', async () => {
    vi.mocked(orderService.getAll).mockResolvedValue([order]);
    vi.mocked(orderService.getReturnRequestsForUser).mockResolvedValue([
      returnRequest,
    ]);
    vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue([
      appointmentNotification,
    ]);

    const notifications = await notificationService.getForUser(
      'user-1',
      'USER',
      'es',
    );

    expect(notifications.map(({ id }) => id)).toEqual([
      'return-1',
      'appointment-event-1',
      'order-1',
    ]);
    expect(notifications[0]).toMatchObject({
      type: 'RETURN_REQUEST',
      requestType: 'RETURN',
      refundCents: null,
    });
    expect(orderService.getAll).toHaveBeenCalledWith({
      userId: 'user-1',
      limit: 10,
      excludeUnpaid: true,
    });
    expect(orderService.getReturnRequestsForUser).toHaveBeenCalledWith(
      'user-1',
      'es',
    );
    expect(orderService.getPendingReturnRequests).not.toHaveBeenCalled();
  });

  test('keeps the twenty most recent', async () => {
    vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue(
      Array.from({ length: 25 }, (_, index) => ({
        ...appointmentNotification,
        id: `appointment-event-${index}`,
      })),
    );

    await expect(
      notificationService.getForUser('user-1', 'USER', 'en'),
    ).resolves.toHaveLength(20);
  });
});

test('therapists only see their appointments', async () => {
  vi.mocked(appointmentService.getNotificationsForUser).mockResolvedValue([
    appointmentNotification,
  ]);

  await expect(
    notificationService.getForUser('therapist-1', 'THERAPIST', 'es'),
  ).resolves.toEqual([appointmentNotification]);
  expect(orderService.getAll).not.toHaveBeenCalled();
  expect(orderService.getPendingReturnRequests).not.toHaveBeenCalled();
  expect(productService.getLowStock).not.toHaveBeenCalled();
});

describe.each(['EMPLOYEE', 'ADMIN'] as const)('notices of the %s', (role) => {
  test('shows what is waiting for the staff, without a limit', async () => {
    vi.mocked(orderService.getPendingReturnRequests).mockResolvedValue([
      returnRequest,
    ]);
    vi.mocked(refundService.getUnfinished).mockResolvedValue([
      {
        id: 'refund-1',
        orderId: 'order-1',
        amountCents: 2253,
        status: 'FAILED',
        failureReason: 'The card was closed',
        createdAt: new Date('2026-12-12T00:00:00Z'),
        provider: 'STRIPE',
        isSent: false,
      },
    ]);
    vi.mocked(orderService.getUnfulfilledPayments).mockResolvedValue([
      {
        id: 'order-2',
        paidWithoutStockAt: new Date('2026-12-11T00:00:00Z'),
        customerName: 'Casey',
        customerEmail: 'casey@example.com',
      },
    ]);
    vi.mocked(productService.getLowStock).mockResolvedValue(
      Array.from({ length: 25 }, (_, index) => ({
        id: `product-${index}`,
        name: 'Rosa de cuarzo',
        stock: 5,
        minStock: 15,
        updatedAt: new Date('2026-12-10T00:00:00Z'),
      })),
    );

    const notifications = await notificationService.getForUser(
      'staff-1',
      role,
      'es',
    );

    expect(notifications).toHaveLength(28);
    expect(notifications.slice(0, 4)).toEqual([
      {
        id: 'return-1',
        type: 'RETURN_REQUEST',
        requestType: 'RETURN',
        items: returnRequest.items,
        orderId: 'order-1',
        status: 'REQUESTED',
        reason: 'The item arrived damaged',
        refundCents: 2253,
        createdAt: '2026-12-13T00:00:00.000Z',
        customerName: 'Casey',
        customerEmail: 'casey@example.com',
      },
      {
        id: 'refund-1',
        type: 'REFUND',
        orderId: 'order-1',
        amountCents: 2253,
        provider: 'STRIPE',
        status: 'FAILED',
        createdAt: '2026-12-12T00:00:00.000Z',
      },
      {
        id: 'order-2',
        type: 'UNFULFILLED_PAYMENT',
        orderId: 'order-2',
        createdAt: '2026-12-11T00:00:00.000Z',
        customerName: 'Casey',
        customerEmail: 'casey@example.com',
      },
      {
        id: 'product-0',
        type: 'LOW_STOCK',
        productId: 'product-0',
        productName: 'Rosa de cuarzo',
        stock: 5,
        minStock: 15,
        createdAt: '2026-12-10T00:00:00.000Z',
      },
    ]);
    expect(productService.getLowStock).toHaveBeenCalledWith('es');
    expect(appointmentService.getNotificationsForUser).not.toHaveBeenCalled();
  });
});
