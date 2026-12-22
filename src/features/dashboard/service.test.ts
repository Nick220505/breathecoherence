import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';

import { dashboardService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    getAll: vi.fn(),
    getStatusCounts: vi.fn(),
    getDailyPaidTotals: vi.fn(),
    getSalesReport: vi.fn(),
  },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getDailyDemand: vi.fn(),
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

  describe('getReportData', () => {
    test('groups sales and appointments by category and reconciles order tax', async () => {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        {
          orderId: 'order-1',
          createdAt: now,
          customerEmail: 'customer@example.com',
          productName: 'Essence',
          categoryName: 'Flower Essence',
          quantity: 1,
          priceCents: 1999,
          subtotalCents: 1999,
          customBlendEssenceIds: null,
        },
        {
          orderId: 'order-1',
          createdAt: now,
          customerEmail: 'customer@example.com',
          productName: 'Pendant',
          categoryName: 'Sacred Geometry',
          quantity: 1,
          priceCents: 1000,
          subtotalCents: 1000,
          customBlendEssenceIds: null,
        },
      ]);
      vi.mocked(appointmentService.getDailyDemand).mockResolvedValue([
        { date: today, appointments: 1, revenueCents: 5000 },
      ]);

      const report = await dashboardService.getReportData();
      const currentDay = report.dailyRevenue.at(-1);

      expect(currentDay).toMatchObject({
        date: today,
        essencesCents: 2119,
        geometryCents: 1060,
        appointmentsCents: 5000,
        appointments: 1,
        taxCents: 180,
      });
      expect(report.totalRevenueCents).toBe(8179);
      expect(report.totalTaxCents).toBe(180);
      expect(
        report.salesHistory.reduce((total, row) => total + row.taxCents, 0),
      ).toBe(report.totalTaxCents);
    });
  });

  describe('getSalesOverviewData', () => {
    test('fills the yearly window with the daily SQL totals', async () => {
      const today = new Date().toISOString().split('T')[0];

      vi.mocked(orderService.getDailyPaidTotals).mockResolvedValue([
        { date: today, revenueCents: 8450, orders: 2 },
      ]);

      const result = await dashboardService.getSalesOverviewData();

      expect(result.length).toBeGreaterThanOrEqual(330);
      expect(result.length).toBeLessThanOrEqual(366);
      expect(result.at(-1)).toEqual({
        date: today,
        revenueCents: 8450,
        orders: 2,
      });

      const emptyDays = result.filter((day) => day.date !== today);
      expect(emptyDays).toHaveLength(result.length - 1);
      expect(
        emptyDays.every(
          ({ revenueCents, orders }) => revenueCents === 0 && orders === 0,
        ),
      ).toBe(true);
    });

    test('ignores daily totals outside the window', async () => {
      const fourHundredDaysAgo = new Date();
      fourHundredDaysAgo.setDate(fourHundredDaysAgo.getDate() - 400);

      vi.mocked(orderService.getDailyPaidTotals).mockResolvedValue([
        {
          date: fourHundredDaysAgo.toISOString().split('T')[0],
          revenueCents: 5000,
          orders: 1,
        },
      ]);

      const result = await dashboardService.getSalesOverviewData();

      expect(result.length).toBeGreaterThanOrEqual(330);
      expect(result.length).toBeLessThanOrEqual(366);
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
        { status: 'CANCELLED', count: 0 },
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
