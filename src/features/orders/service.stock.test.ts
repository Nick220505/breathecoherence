import { beforeEach, describe, expect, test, vi } from 'vitest';

import { products } from '@/features/products/schema';
import { db } from '@/lib/drizzle';

import { orderService } from './service';
import type { CreateOrderInput } from './types';

const { insertValues, updateTable } = vi.hoisted(() => ({
  insertValues: vi.fn(),
  updateTable: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/email');
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/products/service', () => ({ productService: {} }));
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  OrderConfirmationEmail: vi.fn(() => null),
}));
vi.mock('@/lib/drizzle', () => ({
  db: { $count: vi.fn(), transaction: vi.fn() },
}));

const buildOrderInput = (
  status: CreateOrderInput['status'],
): CreateOrderInput => ({
  userId: 'user-1',
  status,
  totalCents: 2119,
  items: [
    {
      productId: 'product-1',
      productName: 'Olive Essence',
      productDescription: null,
      productImageBase64: null,
      customBlendEssenceIds: null,
      quantity: 1,
      priceCents: 1999,
    },
  ],
});

describe('orderService.create stock handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insertValues.mockReturnValue({
      returning: vi.fn().mockResolvedValue([{ id: 'order-1' }]),
    });
    updateTable.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'product-1' }]),
        }),
      }),
    });
    vi.mocked(db.transaction).mockImplementation((callback) =>
      callback({
        insert: () => ({ values: insertValues }),
        update: updateTable,
        rollback: vi.fn(),
      } as never),
    );
  });

  test('saves a pending order without taking its items out of stock', async () => {
    await orderService.create(buildOrderInput('PENDING'));

    expect(insertValues).toHaveBeenCalledWith({
      userId: 'user-1',
      status: 'PENDING',
      totalCents: 2119,
    });
    expect(updateTable).not.toHaveBeenCalled();
  });

  test('takes the items of a paid order out of stock', async () => {
    await orderService.create(buildOrderInput('PAID'));

    expect(insertValues).toHaveBeenCalledWith({
      userId: 'user-1',
      status: 'PAID',
      totalCents: 2119,
    });
    expect(updateTable).toHaveBeenCalledExactlyOnceWith(products);
  });
});
