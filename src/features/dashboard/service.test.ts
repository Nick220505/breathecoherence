import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import { categoryService } from '@/features/categories/service';
import { orderService } from '@/features/orders/service';
import type { SalesReportRow } from '@/features/orders/types';
import { productService } from '@/features/products/service';
import { translationService } from '@/features/translations/service';

import { dashboardService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    getAll: vi.fn(),
    getStatusCounts: vi.fn(),
    getSalesReport: vi.fn(),
  },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getDailyDemand: vi.fn(),
  },
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: {
    getAll: vi.fn(),
  },
}));
vi.mock('@/features/translations/service', () => ({
  translationService: {
    getTranslatedEntities: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: {
    translationConfig: { entityType: 'Product', translatableFields: ['name'] },
    getStockLevels: vi.fn(),
  },
}));
vi.mock('@/features/users/service', () => ({
  userService: {
    getAll: vi.fn(),
  },
}));

const buildCategory = (id: string, name: string, createdAt: string) => ({
  id,
  name,
  defaultName: name,
  slug: null,
  description: name,
  createdAt: new Date(createdAt),
  updatedAt: new Date(createdAt),
});

const buildSale = (sale: Partial<SalesReportRow> = {}): SalesReportRow => ({
  id: 'line-1',
  orderId: 'order-1',
  date: '2026-12-20',
  orderTotalCents: 1060,
  customerEmail: 'customer@example.com',
  productId: 'olive',
  productName: 'Olive Essence',
  categoryId: 'essences',
  quantity: 1,
  returnedQuantity: 0,
  subtotalCents: 1000,
  customBlendEssenceIds: null,
  ...sale,
});

describe('DashboardService', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-01T00:30:00Z') });
    vi.mocked(orderService.getSalesReport).mockResolvedValue([]);
    vi.mocked(appointmentService.getDailyDemand).mockResolvedValue([]);
    vi.mocked(translationService.getTranslatedEntities).mockResolvedValue([]);
    vi.mocked(categoryService.getAll).mockResolvedValue([
      buildCategory('candles', 'Velas', '2026-05-01'),
      buildCategory('essences', 'Esencias Florales', '2026-01-01'),
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getReportData', () => {
    test('uses the tax that was charged and separates booked appointments', async () => {
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({ id: 'line-1', subtotalCents: 1999, orderTotalCents: 3179 }),
        buildSale({
          id: 'line-2',
          productId: 'pendant',
          categoryId: 'geometry',
          subtotalCents: 1000,
          orderTotalCents: 3179,
        }),
      ]);
      vi.mocked(appointmentService.getDailyDemand).mockResolvedValue([
        { date: '2026-12-10', appointments: 2, revenueCents: 10_000 },
      ]);

      const report = await dashboardService.getReportData(
        { period: 'this-month' },
        'en',
      );

      expect(report.totals).toEqual({
        subtotalCents: 2999,
        taxCents: 180,
        totalCents: 3179,
        appointmentsCents: 10_000,
      });
      expect(report.monthlyTotals).toEqual([
        { month: '2026-12', ...report.totals },
      ]);
      expect(
        report.salesHistory.map(({ id, taxCents, totalCents }) => ({
          id,
          taxCents,
          totalCents,
        })),
      ).toEqual([
        { id: 'line-1', taxCents: 120, totalCents: 2119 },
        { id: 'line-2', taxCents: 60, totalCents: 1060 },
        { id: 'appointments-2026-12-10', taxCents: 0, totalCents: 10_000 },
      ]);
    });

    test('reports no tax for an old order that was charged without it', async () => {
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({ subtotalCents: 10_000, orderTotalCents: 10_000 }),
      ]);

      const report = await dashboardService.getReportData(
        { period: 'this-month' },
        'en',
      );

      expect(report.totals).toMatchObject({
        subtotalCents: 10_000,
        taxCents: 0,
        totalCents: 10_000,
      });
      expect(report.salesHistory[0]).toMatchObject({
        taxCents: 0,
        totalCents: 10_000,
      });
    });

    test('leaves the returned units out of the income and the tax', async () => {
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({
          id: 'line-1',
          quantity: 3,
          returnedQuantity: 1,
          subtotalCents: 3000,
          orderTotalCents: 4240,
        }),
        buildSale({
          id: 'line-2',
          returnedQuantity: 1,
          orderTotalCents: 4240,
        }),
      ]);

      const report = await dashboardService.getReportData(
        { period: 'this-month' },
        'en',
      );

      expect(report.totals).toMatchObject({
        subtotalCents: 2000,
        taxCents: 120,
        totalCents: 2120,
      });
      expect(report.salesHistory).toHaveLength(1);
      expect(report.salesHistory[0]).toMatchObject({
        id: 'line-1',
        quantity: 2,
      });
    });

    test('ends the range on the Florida date and asks for the chosen period', async () => {
      const report = await dashboardService.getReportData(
        { period: 'last-12-months' },
        'en',
      );

      expect(report).toMatchObject({
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(report.monthlyTotals).toHaveLength(12);
      expect(orderService.getSalesReport).toHaveBeenCalledWith({
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(appointmentService.getDailyDemand).toHaveBeenCalledWith(
        '2026-01-01',
        '2026-12-31',
      );
    });

    test('groups the income by the real categories, by day in one month and by month in longer periods', async () => {
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({ id: 'line-1', orderId: 'order-1' }),
        buildSale({ id: 'line-2', orderId: 'order-2' }),
        buildSale({ id: 'line-3', orderId: 'order-3', categoryId: 'candles' }),
        buildSale({ id: 'line-4', orderId: 'order-4', categoryId: null }),
      ]);
      vi.mocked(appointmentService.getDailyDemand).mockResolvedValue([
        { date: '2026-12-20', appointments: 1, revenueCents: 5000 },
      ]);
      const point = {
        categoryCents: { essences: 2000, candles: 1000 },
        uncategorizedCents: 1000,
        appointmentsCents: 5000,
      };

      const month = await dashboardService.getReportData(
        { period: 'this-month' },
        'en',
      );
      const quarter = await dashboardService.getReportData(
        { period: 'this-quarter' },
        'en',
      );

      expect(month.revenueChart.granularity).toBe('day');
      expect(month.revenueChart.points).toHaveLength(31);
      expect(month.revenueChart.points[19]).toEqual({
        date: '2026-12-20',
        ...point,
      });
      expect(quarter.revenueChart.granularity).toBe('month');
      expect(quarter.revenueChart.points.map(({ date }) => date)).toEqual([
        '2026-10',
        '2026-11',
        '2026-12',
      ]);
      expect(quarter.revenueChart.points[2]).toEqual({
        date: '2026-12',
        ...point,
      });
      expect(month.categories.map(({ id }) => id)).toEqual([
        'essences',
        'candles',
      ]);
    });

    test('names products, blends and categories in the panel language', async () => {
      vi.mocked(translationService.getTranslatedEntities).mockResolvedValue([
        { id: 'olive', name: 'Esencia de Olivo' },
        { id: 'rose', name: 'Esencia de Rosa' },
        { id: 'untranslated', name: '' },
      ]);
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({ id: 'line-1' }),
        buildSale({
          id: 'line-2',
          productId: 'untranslated',
          productName: 'New Essence',
        }),
        buildSale({
          id: 'line-3',
          productId: null,
          productName: 'Custom Blend (Olive, Rose)',
          customBlendEssenceIds: ['olive', 'rose'],
        }),
        buildSale({
          id: 'line-4',
          productId: null,
          productName: 'Custom Blend (Olive, Deleted)',
          customBlendEssenceIds: ['olive', 'deleted'],
        }),
      ]);

      const { salesHistory } = await dashboardService.getReportData(
        { period: 'this-month' },
        'es',
      );

      expect(
        salesHistory.map(
          ({ description, customBlendEssenceNames, categoryName }) => ({
            description,
            customBlendEssenceNames,
            categoryName,
          }),
        ),
      ).toEqual([
        {
          description: 'Esencia de Olivo',
          customBlendEssenceNames: null,
          categoryName: 'Esencias Florales',
        },
        {
          description: 'New Essence',
          customBlendEssenceNames: null,
          categoryName: 'Esencias Florales',
        },
        {
          description: 'Custom Blend (Olive, Rose)',
          customBlendEssenceNames: ['Esencia de Olivo', 'Esencia de Rosa'],
          categoryName: 'Esencias Florales',
        },
        {
          description: 'Custom Blend (Olive, Deleted)',
          customBlendEssenceNames: null,
          categoryName: 'Esencias Florales',
        },
      ]);
      expect(categoryService.getAll).toHaveBeenCalledWith('es');
    });
  });

  describe('getServiceDemandData', () => {
    test('counts the appointments of twelve months with every day of the current one', async () => {
      vi.mocked(appointmentService.getDailyDemand).mockResolvedValue([
        { date: '2026-03-02', appointments: 4, revenueCents: 20_000 },
        { date: '2026-03-31', appointments: 5, revenueCents: 25_000 },
        { date: '2026-12-31', appointments: 1, revenueCents: 5000 },
      ]);

      const demand = await dashboardService.getServiceDemandData();

      expect(appointmentService.getDailyDemand).toHaveBeenCalledWith(
        '2026-01-01',
        '2026-12-31',
      );
      expect(demand).toHaveLength(12);
      expect(demand.filter(({ appointments }) => appointments > 0)).toEqual([
        { month: '2026-03', appointments: 9 },
        { month: '2026-12', appointments: 1 },
      ]);
    });
  });

  describe('getSalesOverviewData', () => {
    test('fills every Florida day of the last twelve months', async () => {
      vi.mocked(orderService.getSalesReport).mockResolvedValue([
        buildSale({ id: 'line-1', date: '2026-12-31', orderTotalCents: 2120 }),
        buildSale({ id: 'line-2', date: '2026-12-31', orderTotalCents: 2120 }),
        buildSale({
          id: 'line-3',
          orderId: 'order-2',
          date: '2026-12-31',
          quantity: 2,
          returnedQuantity: 1,
          subtotalCents: 4000,
          orderTotalCents: 4240,
        }),
      ]);

      const result = await dashboardService.getSalesOverviewData();

      expect(orderService.getSalesReport).toHaveBeenCalledWith({
        startDate: '2026-01-01',
        endDate: '2026-12-31',
      });
      expect(result).toHaveLength(365);
      expect(result[0]).toEqual({
        date: '2026-01-01',
        revenueCents: 0,
        orders: 0,
      });
      expect(result.at(-1)).toEqual({
        date: '2026-12-31',
        revenueCents: 4240,
        orders: 2,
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
        {
          id: 'product-1',
          name: 'Tourmaline Pendant',
          stock: 2,
          minStock: 5,
          updatedAt: new Date('2026-01-03T00:00:00Z'),
        },
        {
          id: 'product-2',
          name: 'Rose Quartz Bracelet',
          stock: 7,
          minStock: 5,
          updatedAt: new Date('2026-01-03T00:00:00Z'),
        },
      ];
      vi.mocked(productService.getStockLevels).mockResolvedValue(stockLevels);

      const result = await dashboardService.getProductStockData('es');

      expect(result).toEqual(stockLevels);
      expect(productService.getStockLevels).toHaveBeenCalledWith('es');
    });
  });
});
