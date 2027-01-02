import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from './service';

const { runQuery } = vi.hoisted(() => ({ runQuery: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/email');
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/products/service', () => ({ productService: {} }));
vi.mock('@/features/taxes/service', () => ({ taxService: {} }));
vi.mock('@/features/refunds/service', () => ({ refundService: {} }));
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  OrderConfirmationEmail: vi.fn(() => null),
}));
vi.mock('@/lib/drizzle', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  return { db: drizzle(runQuery) };
});

const startOfDayInFlorida = (parameter: string) =>
  `${parameter}::date::timestamp at time zone 'America/New_York' at time zone 'UTC'`;

describe('OrderService reports', () => {
  const dateRange = { startDate: '2026-01-01', endDate: '2026-01-31' };

  beforeEach(() => {
    vi.clearAllMocks();
    runQuery.mockResolvedValue({ rows: [] });
  });

  test('limits the sales report to the Florida dates of the range', async () => {
    await orderService.getSalesReport(dateRange);

    const [query, params] = runQuery.mock.lastCall ?? [];
    expect(query).toContain(
      `"orders"."created_at" >= ${startOfDayInFlorida('$3')} and "orders"."created_at" < ${startOfDayInFlorida('$4')}`,
    );
    expect(query).toContain('"orders"."status" in ($5, $6)');
    expect(params).toEqual([
      'RETURN',
      'APPROVED',
      '2026-01-01',
      '2026-02-01',
      'PAID',
      'SHIPPED',
      0,
    ]);
  });

  test('reads the charged total and the category of a custom blend from its essences', async () => {
    await orderService.getSalesReport(dateRange);

    const [query] = runQuery.mock.lastCall ?? [];
    expect(query).toContain('"orders"."total_cents"');
    expect(query).toContain(
      'left join "products" on "products"."id" = coalesce("order_items"."product_id", "order_items"."custom_blend_essence_ids" ->> 0)',
    );
  });

  test('counts only the units of approved returns as returned', async () => {
    await orderService.getSalesReport(dateRange);

    const [query] = runQuery.mock.lastCall ?? [];
    expect(query).toContain(
      'where ("return_requests"."type" = $1 and "return_requests"."status" = $2) group by "return_request_items"."order_item_id"',
    );
  });
});
