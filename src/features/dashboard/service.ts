import 'server-only';

import { orderService } from '@/features/orders/service';
import { orderStatusEnum, type OrderStatus } from '@/features/orders/schema';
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

    const allOrders = await orderService.getOrdersInDateRange({
      startDate: sevenDaysAgo,
      endDate: new Date(),
    });

    const orders = allOrders.filter(
      (order) => order.status === 'PAID' || order.status === 'SHIPPED',
    );

    const salesByDay = new Map<string, { revenue: number; orders: number }>();

    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      salesByDay.set(dateStr, { revenue: 0, orders: 0 });
    }

    orders.forEach((order) => {
      const dateStr = order.createdAt.toISOString().split('T')[0];
      const existing = salesByDay.get(dateStr);
      if (existing) {
        existing.revenue += order.total;
        existing.orders += 1;
      }
    });

    const salesOverview = Array.from(salesByDay.entries())
      .map(([date, dailySales]) => ({
        date,
        revenue: dailySales.revenue,
        orders: dailySales.orders,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
    return salesOverview;
  },

  async getOrderStatusData(): Promise<OrderStatusData[]> {
    const orders = await orderService.getAll();

    const statusCounts = new Map<OrderStatus, number>(
      orderStatusEnum.enumValues.map((status) => [status, 0]),
    );

    for (const order of orders) {
      const current = statusCounts.get(order.status) ?? 0;
      statusCounts.set(order.status, current + 1);
    }

    const orderStatusData = Array.from(statusCounts.entries()).map(
      ([status, count]) => ({ status, count }),
    );
    return orderStatusData;
  },

  async getProductStockData(locale: string): Promise<ProductStockData[]> {
    const products = await productService.getAll(locale);

    const productStockData = products
      .map((product) => ({
        id: product.id,
        name: product.name,
        stock: product.stock,
      }))
      .sort((a, b) => a.stock - b.stock);
    return productStockData;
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
        amount: order.total,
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
