import 'server-only';

import { appointmentService } from '@/features/appointments/service';
import { calculateCheckoutTotals } from '@/features/checkout/pricing';
import { ORDER_STATUSES } from '@/features/orders/constants';
import type { OrderStatus } from '@/features/orders/schema';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { userService } from '@/features/users/service';

import type {
  OrderStatusData,
  DailyRevenueData,
  ProductStockData,
  RecentActivityData,
  ReportData,
  RevenueCategory,
  SalesOverviewData,
} from './types';

export const dashboardService = {
  async getReportData(): Promise<ReportData> {
    const endDate = new Date();
    const today = new Date(
      Date.UTC(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate(),
      ),
    );
    const startDate = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1),
    );
    const startDateIso = startDate.toISOString().slice(0, 10);
    const endDateIso = today.toISOString().slice(0, 10);

    const [salesRows, appointmentDemand] = await Promise.all([
      orderService.getSalesReport({ startDate, endDate }),
      appointmentService.getDailyDemand(startDateIso, endDateIso),
    ]);

    const dailyRevenue = new Map<string, DailyRevenueData>();
    for (
      const currentDate = new Date(startDate);
      currentDate <= today;
      currentDate.setUTCDate(currentDate.getUTCDate() + 1)
    ) {
      dailyRevenue.set(currentDate.toISOString().slice(0, 10), {
        date: currentDate.toISOString().slice(0, 10),
        essencesCents: 0,
        geometryCents: 0,
        appointmentsCents: 0,
        taxCents: 0,
        appointments: 0,
      });
    }

    const salesByOrder = new Map<string, typeof salesRows>();
    for (const row of salesRows) {
      const orderRows = salesByOrder.get(row.orderId);
      if (orderRows) orderRows.push(row);
      else salesByOrder.set(row.orderId, [row]);
    }

    const salesHistory: ReportData['salesHistory'] = [];

    for (const orderRows of salesByOrder.values()) {
      const orderSubtotal = orderRows.reduce(
        (sum, row) => sum + row.subtotalCents,
        0,
      );
      const orderTaxCents = calculateCheckoutTotals(orderSubtotal).taxCents;

      let allocatedTaxCents = 0;
      orderRows.forEach((row, index) => {
        const category: RevenueCategory =
          row.customBlendEssenceIds?.length ||
          row.categoryName?.toLowerCase().includes('essence')
            ? 'essences'
            : 'geometry';
        const lineTaxCents =
          index === orderRows.length - 1
            ? orderTaxCents - allocatedTaxCents
            : orderSubtotal === 0
              ? 0
              : Math.round((orderTaxCents * row.subtotalCents) / orderSubtotal);
        allocatedTaxCents += lineTaxCents;
        const date = row.createdAt.toISOString().slice(0, 10);
        const dayData = dailyRevenue.get(date);

        if (dayData) {
          if (category === 'essences') {
            dayData.essencesCents += row.subtotalCents + lineTaxCents;
          } else {
            dayData.geometryCents += row.subtotalCents + lineTaxCents;
          }
          dayData.taxCents += lineTaxCents;
        }

        salesHistory.push({
          id: row.orderId,
          date,
          customerEmail: row.customerEmail,
          description: row.productName,
          quantity: row.quantity,
          category,
          subtotalCents: row.subtotalCents,
          taxCents: lineTaxCents,
          totalCents: row.subtotalCents + lineTaxCents,
        });
      });
    }

    for (const demand of appointmentDemand) {
      const dayData = dailyRevenue.get(demand.date);
      if (dayData) {
        dayData.appointmentsCents += demand.revenueCents;
        dayData.appointments += demand.appointments;
      }

      salesHistory.push({
        id: `appointments-${demand.date}`,
        date: demand.date,
        customerEmail: null,
        description: '',
        quantity: demand.appointments,
        category: 'therapeuticAppointments',
        subtotalCents: demand.revenueCents,
        taxCents: 0,
        totalCents: demand.revenueCents,
      });
    }

    const dailyReport = Array.from(dailyRevenue.values());
    const monthlyRevenueMap = new Map<
      string,
      ReportData['monthlyRevenue'][number]
    >();
    for (const day of dailyReport) {
      const month = day.date.slice(0, 7);
      const monthData = monthlyRevenueMap.get(month) ?? {
        month,
        essencesCents: 0,
        geometryCents: 0,
        appointmentsCents: 0,
        taxCents: 0,
        appointments: 0,
      };
      monthData.essencesCents += day.essencesCents;
      monthData.geometryCents += day.geometryCents;
      monthData.appointmentsCents += day.appointmentsCents;
      monthData.taxCents += day.taxCents;
      monthData.appointments += day.appointments;
      monthlyRevenueMap.set(month, monthData);
    }

    const monthlyReport = Array.from(monthlyRevenueMap.values());
    const totalRevenueCents = dailyReport.reduce(
      (sum, day) =>
        sum + day.essencesCents + day.geometryCents + day.appointmentsCents,
      0,
    );
    const totalTaxCents = dailyReport.reduce(
      (sum, day) => sum + day.taxCents,
      0,
    );

    return {
      dailyRevenue: dailyReport,
      monthlyRevenue: monthlyReport,
      salesHistory: salesHistory.toSorted((first, second) =>
        second.date.localeCompare(first.date),
      ),
      totalRevenueCents,
      totalTaxCents,
    };
  },

  async getSalesOverviewData(): Promise<SalesOverviewData[]> {
    const endDate = new Date();
    const today = new Date(
      Date.UTC(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate(),
      ),
    );
    const startDate = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1),
    );

    const dailyTotals = await orderService.getDailyPaidTotals({
      startDate,
      endDate,
    });

    const salesByDay = new Map<
      string,
      { revenueCents: number; orders: number }
    >();

    for (
      const date = new Date(startDate);
      date <= today;
      date.setUTCDate(date.getUTCDate() + 1)
    ) {
      const dateString = date.toISOString().slice(0, 10);
      salesByDay.set(dateString, { revenueCents: 0, orders: 0 });
    }

    dailyTotals.forEach((dailyTotal) => {
      const existing = salesByDay.get(dailyTotal.date);
      if (existing) {
        existing.revenueCents += dailyTotal.revenueCents;
        existing.orders += dailyTotal.orders;
      }
    });

    const salesOverview = Array.from(salesByDay.entries())
      .map(([date, dailySales]) => ({
        date,
        revenueCents: dailySales.revenueCents,
        orders: dailySales.orders,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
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
        status: order.status,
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
