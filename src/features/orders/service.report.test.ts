import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from './service';

const { runQuery } = vi.hoisted(() => ({ runQuery: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/email');
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/products/service', () => ({ productService: {} }));
vi.mock('@/components/email-templates/order-confirmation-email', () => ({
  OrderConfirmationEmail: vi.fn(() => null),
}));
vi.mock('@/lib/drizzle', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  return { db: drizzle(runQuery) };
});

const floridaDate = (column: string) =>
  `to_char(${column} at time zone 'UTC' at time zone 'America/New_York', 'YYYY-MM-DD')`;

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
      `${floridaDate('"orders"."created_at"')} >= $1 and ${floridaDate('"orders"."created_at"')} <= $2`,
    );
    expect(query).toContain('"orders"."status" in ($3, $4)');
    expect(params).toEqual(['2026-01-01', '2026-01-31', 'PAID', 'SHIPPED']);
  });

  test('reads the charged total and the category of a custom blend from its essences', async () => {
    await orderService.getSalesReport(dateRange);

    const [query] = runQuery.mock.lastCall ?? [];
    expect(query).toContain('"orders"."total_cents"');
    expect(query).toContain(
      'left join "products" on "products"."id" = coalesce("order_items"."product_id", "order_items"."custom_blend_essence_ids" ->> 0)',
    );
  });

  test('groups the paid totals by Florida day', async () => {
    await orderService.getDailyPaidTotals(dateRange);

    const [query, params] = runQuery.mock.lastCall ?? [];
    expect(query).toContain(`group by ${floridaDate('"orders"."created_at"')}`);
    expect(params).toEqual(['2026-01-01', '2026-01-31', 'PAID', 'SHIPPED']);
  });
});
