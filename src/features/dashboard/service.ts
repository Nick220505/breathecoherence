import 'server-only';

import { ORDER_STATUSES } from '@/features/orders/constants';
import type { OrderStatus } from '@/features/orders/schema';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { userService } from '@/features/users/service';

import type {
  OrderStatusData,
  ProductStockData,
  RecentActivityData,
  SalesOverviewData,
} from './types';

export const dashboardService = {
  async getSalesOverviewData(): Promise<SalesOverviewData[]> {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const dailyTotals = await orderService.getDailyPaidTotals({
      startDate: sevenDaysAgo,
      endDate: new Date(),
    });

    const salesByDay = new Map<
      string,
      { revenueCents: number; orders: number }
    >();

    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      salesByDay.set(dateStr, { revenueCents: 0, orders: 0 });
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
