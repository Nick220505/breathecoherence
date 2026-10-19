import { beforeEach, describe, expect, test, vi } from 'vitest';

import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';

import { dashboardService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    getAll: vi.fn(),
    getStatusCounts: vi.fn(),
    getDailyPaidTotals: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: {
    getStockLevels: vi.fn(),
  },
}));
vi.mock('@/features/users/service', () => ({
  userService: {
    getAll: vi.fn(),
  },
}));

describe('DashboardService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getSalesOverviewData', () => {
    test('fills the seven-day window with the daily SQL totals', async () => {
      const today = new Date().toISOString().split('T')[0];

      vi.mocked(orderService.getDailyPaidTotals).mockResolvedValue([
        { date: today, revenueCents: 8450, orders: 2 },
      ]);

      const result = await dashboardService.getSalesOverviewData();

      expect(result).toHaveLength(7);
      expect(result.at(-1)).toEqual({
        date: today,
        revenueCents: 8450,
        orders: 2,
      });

      const emptyDays = result.filter((day) => day.date !== today);
      expect(emptyDays).toHaveLength(6);
      expect(
        emptyDays.every(
          ({ revenueCents, orders }) => revenueCents === 0 && orders === 0,
        ),
      ).toBe(true);
    });

    test('ignores daily totals outside the window', async () => {
      const tenDaysAgo = new Date();
      tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

      vi.mocked(orderService.getDailyPaidTotals).mockResolvedValue([
        {
          date: tenDaysAgo.toISOString().split('T')[0],
          revenueCents: 5000,
          orders: 1,
        },
      ]);

      const result = await dashboardService.getSalesOverviewData();

      expect(result).toHaveLength(7);
      expect(
        result.every(
          ({ revenueCents, orders }) => revenueCents === 0 && orders === 0,
        ),
      ).toBe(true);
    });

    test('asks the order service for the paid totals of the range', async () => {
      vi.mocked(orderService.getDailyPaidTotals).mockResolvedValue([]);

      await dashboardService.getSalesOverviewData();

      expect(orderService.getDailyPaidTotals).toHaveBeenCalledWith({
        startDate: expect.any(Date),
        endDate: expect.any(Date),
      });
    });
  });

  describe('getOrderStatusData', () => {
    test('zero-fills every status from the SQL counts', async () => {
      vi.mocked(orderService.getStatusCounts).mockResolvedValue([
        { status: 'PAID', count: 3 },
        { status: 'RETURNED', count: 1 },
      ]);

      const result = await dashboardService.getOrderStatusData();

      expect(result).toEqual([
        { status: 'PENDING', count: 0 },
        { status: 'PAID', count: 3 },
        { status: 'SHIPPED', count: 0 },
        { status: 'RETURNED', count: 1 },
      ]);
      expect(orderService.getAll).not.toHaveBeenCalled();
    });
  });

  describe('getProductStockData', () => {
    test('returns the translated stock levels from the product service', async () => {
      const stockLevels = [
        { id: 'product-1', name: 'Tourmaline Pendant', stock: 2 },
        { id: 'product-2', name: 'Rose Quartz Bracelet', stock: 7 },
      ];
      vi.mocked(productService.getStockLevels).mockResolvedValue(stockLevels);

      const result = await dashboardService.getProductStockData('es');

      expect(result).toEqual(stockLevels);
      expect(productService.getStockLevels).toHaveBeenCalledWith('es');
    });
  });
});
