import type { OrderStatus } from '@/features/orders/schema';

export interface SalesOverviewData {
  date: string;
  revenue: number;
  orders: number;
}

export interface OrderStatusData {
  status: OrderStatus;
  count: number;
}

export interface ProductStockData {
  id: string;
  name: string;
  stock: number;
}

export interface RecentActivityData {
  id: string;
  type: 'order' | 'user';
  actorEmail: string | null;
  createdAt: string;
  status?: OrderStatus;
  amount?: number;
}
