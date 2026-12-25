import 'server-only';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getMonthEnd,
  getMonthStart,
} from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import { categoryService } from '@/features/categories/service';
import { ORDER_STATUSES } from '@/features/orders/constants';
import type { OrderStatus } from '@/features/orders/schema';
import { orderService } from '@/features/orders/service';
import type { SalesReportRow } from '@/features/orders/types';
import { productService } from '@/features/products/service';
import { translationService } from '@/features/translations/service';
import { userService } from '@/features/users/service';
import { getFirst } from '@/lib/get-first';

import { getReportDateRange } from './report-period';
import type {
  MonthlyServiceDemand,
  OrderStatusData,
  ProductStockData,
  RecentActivityData,
  ReportData,
  ReportDateRange,
  ReportTotals,
  RevenueChartData,
  RevenueChartPoint,
  SalesHistoryRow,
  SalesOverviewData,
} from './types';
import type { ReportFilter } from './validators';

const getMonth = (date: string) => date.slice(0, 7);

const getDays = ({ startDate, endDate }: ReportDateRange): string[] => {
  const days: string[] = [];
  for (let day = startDate; day <= endDate; day = addCalendarDays(day, 1)) {
    days.push(day);
  }
  return days;
};

const getMonths = ({ startDate, endDate }: ReportDateRange): string[] => {
  const months: string[] = [];
  for (
    let monthStart = getMonthStart(startDate);
    monthStart <= endDate;
    monthStart = getMonthStart(monthStart, 1)
  ) {
    months.push(getMonth(monthStart));
  }
  return months;
};

const getLineTaxes = (salesRows: SalesReportRow[]): Map<string, number> => {
  const rowsByOrder = new Map<string, SalesReportRow[]>();
  for (const row of salesRows) {
    const orderRows = rowsByOrder.get(row.orderId);
    if (orderRows) orderRows.push(row);
    else rowsByOrder.set(row.orderId, [row]);
  }

  const lineTaxes = new Map<string, number>();
  for (const orderRows of rowsByOrder.values()) {
    const subtotalCents = orderRows.reduce(
      (sum, row) => sum + row.subtotalCents,
      0,
    );
    const { orderTotalCents } = getFirst(orderRows);
    const taxCents = Math.max(0, orderTotalCents - subtotalCents);
    let allocatedTaxCents = 0;

    orderRows.forEach((row, index) => {
      const lineTaxCents =
        index === orderRows.length - 1
          ? taxCents - allocatedTaxCents
          : subtotalCents === 0
            ? 0
            : Math.round((taxCents * row.subtotalCents) / subtotalCents);
      allocatedTaxCents += lineTaxCents;
      lineTaxes.set(row.id, lineTaxCents);
    });
  }
  return lineTaxes;
};

const getNetSales = (
  salesRows: SalesReportRow[],
): (SalesReportRow & { taxCents: number })[] => {
  const lineTaxes = getLineTaxes(salesRows);
  return salesRows
    .filter(({ quantity, returnedQuantity }) => quantity > returnedQuantity)
    .map((row) => {
      const keptQuantity = row.quantity - row.returnedQuantity;
      const keepShare = (cents: number) =>
        Math.round((cents * keptQuantity) / row.quantity);
      return {
        ...row,
        quantity: keptQuantity,
        subtotalCents: keepShare(row.subtotalCents),
        taxCents: keepShare(lineTaxes.get(row.id) ?? 0),
      };
    });
};

const getTranslatedProductNames = async (
  salesRows: SalesReportRow[],
  locale: string,
): Promise<Map<string, string>> => {
  const productIds = new Set(
    salesRows.flatMap(({ productId, customBlendEssenceIds }) =>
      productId ? [productId] : (customBlendEssenceIds ?? []),
    ),
  );
  const products = await translationService.getTranslatedEntities(
    Array.from(productIds, (id) => ({ id, name: '' })),
    locale,
    productService.translationConfig,
  );
  return new Map(
    products
      .filter(({ name }) => name)
      .map(({ id, name }): [string, string] => [id, name]),
  );
};

const getCustomBlendEssenceNames = (
  { customBlendEssenceIds }: SalesReportRow,
  productNames: Map<string, string>,
): string[] | null => {
  if (!customBlendEssenceIds?.length) return null;
  const essenceNames = customBlendEssenceIds.flatMap(
    (essenceId) => productNames.get(essenceId) ?? [],
  );
  return essenceNames.length === customBlendEssenceIds.length
    ? essenceNames
    : null;
};

const sumTotals = (rows: SalesHistoryRow[]): ReportTotals => {
  const totals = {
    subtotalCents: 0,
    taxCents: 0,
    totalCents: 0,
    appointmentsCents: 0,
  };
  for (const row of rows) {
    if (row.type === 'APPOINTMENTS') {
      totals.appointmentsCents += row.totalCents;
      continue;
    }
    totals.subtotalCents += row.subtotalCents;
    totals.taxCents += row.taxCents;
    totals.totalCents += row.totalCents;
  }
  return totals;
};

const buildRevenueChart = (
  rows: SalesHistoryRow[],
  dateRange: ReportDateRange,
): RevenueChartData => {
  const months = getMonths(dateRange);
  const granularity = months.length === 1 ? 'day' : 'month';
  const points = new Map(
    (granularity === 'day' ? getDays(dateRange) : months).map(
      (date): [string, RevenueChartPoint] => [
        date,
        {
          date,
          categoryCents: {},
          uncategorizedCents: 0,
          appointmentsCents: 0,
        },
      ],
    ),
  );

  for (const { type, date, categoryId, subtotalCents } of rows) {
    const point = points.get(granularity === 'day' ? date : getMonth(date));
    if (!point) continue;
    if (type === 'APPOINTMENTS') {
      point.appointmentsCents += subtotalCents;
    } else if (categoryId) {
      point.categoryCents[categoryId] =
        (point.categoryCents[categoryId] ?? 0) + subtotalCents;
    } else {
      point.uncategorizedCents += subtotalCents;
    }
  }
  return { granularity, points: [...points.values()] };
};

export const dashboardService = {
  async getReportData(
    filter: ReportFilter,
    locale: string,
  ): Promise<ReportData> {
    const dateRange = getReportDateRange(filter, getCurrentDateInFlorida());

    const [salesRows, appointmentDemand, allCategories] = await Promise.all([
      orderService.getSalesReport(dateRange),
      appointmentService.getDailyDemand(dateRange.startDate, dateRange.endDate),
      categoryService.getAll(locale),
    ]);
    const categories = allCategories
      .toSorted(
        (first, second) =>
          first.createdAt.getTime() - second.createdAt.getTime(),
      )
      .map(({ id, name }) => ({ id, name }));
    const categoryNames = new Map(
      categories.map(({ id, name }): [string, string] => [id, name]),
    );
    const productNames = await getTranslatedProductNames(salesRows, locale);

    const productRows = getNetSales(salesRows).map((row): SalesHistoryRow => ({
      id: row.id,
      type: 'PRODUCT',
      date: row.date,
      customerEmail: row.customerEmail,
      description:
        (row.productId && productNames.get(row.productId)) || row.productName,
      customBlendEssenceNames: getCustomBlendEssenceNames(row, productNames),
      quantity: row.quantity,
      categoryId: row.categoryId,
      categoryName: row.categoryId
        ? (categoryNames.get(row.categoryId) ?? null)
        : null,
      subtotalCents: row.subtotalCents,
      taxCents: row.taxCents,
      totalCents: row.subtotalCents + row.taxCents,
    }));
    const appointmentRows = appointmentDemand.map(
      ({ date, appointments, revenueCents }): SalesHistoryRow => ({
        id: `appointments-${date}`,
        type: 'APPOINTMENTS',
        date,
        customerEmail: null,
        description: '',
        customBlendEssenceNames: null,
        quantity: appointments,
        categoryId: null,
        categoryName: null,
        subtotalCents: revenueCents,
        taxCents: 0,
        totalCents: revenueCents,
      }),
    );
    const salesHistory = [...productRows, ...appointmentRows].toSorted(
      (first, second) => second.date.localeCompare(first.date),
    );
    const monthlyTotals = getMonths(dateRange).map((month) => ({
      month,
      ...sumTotals(salesHistory.filter((row) => getMonth(row.date) === month)),
    }));

    return {
      ...dateRange,
      totals: sumTotals(salesHistory),
      monthlyTotals,
      categories,
      revenueChart: buildRevenueChart(salesHistory, dateRange),
      salesHistory,
    };
  },

  async getServiceDemandData(): Promise<MonthlyServiceDemand[]> {
    const today = getCurrentDateInFlorida();
    const dateRange = {
      startDate: getMonthStart(today, -11),
      endDate: getMonthEnd(today),
    };
    const dailyDemand = await appointmentService.getDailyDemand(
      dateRange.startDate,
      dateRange.endDate,
    );

    const serviceDemand = getMonths(dateRange).map((month) => ({
      month,
      appointments: dailyDemand
        .filter(({ date }) => getMonth(date) === month)
        .reduce((total, { appointments }) => total + appointments, 0),
    }));
    return serviceDemand;
  },

  async getSalesOverviewData(): Promise<SalesOverviewData[]> {
    const today = getCurrentDateInFlorida();
    const dateRange = {
      startDate: getMonthStart(today, -11),
      endDate: today,
    };
    const salesRows = await orderService.getSalesReport(dateRange);
    const salesByDay = Map.groupBy(getNetSales(salesRows), ({ date }) => date);

    const salesOverview = getDays(dateRange).map((date) => {
      const sales = salesByDay.get(date) ?? [];
      return {
        date,
        revenueCents: sales.reduce(
          (total, { subtotalCents, taxCents }) =>
            total + subtotalCents + taxCents,
          0,
        ),
        orders: new Set(sales.map(({ orderId }) => orderId)).size,
      };
    });
    return salesOverview;
  },

  async getOrderStatusData(): Promise<OrderStatusData[]> {
    const statusCounts = await orderService.getStatusCounts();

    const countsByStatus = new Map<OrderStatus, number>(
      statusCounts.map(({ status, count }): [OrderStatus, number] => [
        status,
        count,
      ]),
    );

    const orderStatusData = ORDER_STATUSES.map((status) => ({
      status,
      count: countsByStatus.get(status) ?? 0,
    }));
    return orderStatusData;
  },

  async getProductStockData(locale: string): Promise<ProductStockData[]> {
    const stockLevels = await productService.getStockLevels(locale);
    return stockLevels;
  },

  async getRecentActivityData(): Promise<RecentActivityData[]> {
    const recentActivityLimit = 10;
    const [recentOrders, recentUsers] = await Promise.all([
      orderService.getAll({ limit: recentActivityLimit }),
      userService.getAll({ limit: recentActivityLimit }),
    ]);

    const activities: RecentActivityData[] = [];

    recentOrders.forEach((order) => {
      activities.push({
        id: order.id,
        type: 'order',
        actorEmail: order.user,
        createdAt: order.createdAt.toISOString(),
        order: {
          status: order.status,
          paymentMethod: order.paymentMethod,
          paidWithoutStockAt: order.paidWithoutStockAt,
        },
        amountCents: order.totalCents,
      });
    });

    recentUsers.forEach((user) => {
      activities.push({
        id: user.id,
        type: 'user',
        actorEmail: user.email,
        createdAt: user.createdAt.toISOString(),
      });
    });

    const recentActivity = activities
      .toSorted(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, recentActivityLimit);
    return recentActivity;
  },
};
