import type { Order, OrderStatus } from '@/features/orders/schema';

export interface SalesOverviewData {
  date: string;
  revenueCents: number;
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
  minStock: number;
}

export interface RecentActivityData {
  id: string;
  type: 'order' | 'user';
  actorEmail: string | null;
  createdAt: string;
  order?: Pick<Order, 'status' | 'paymentMethod' | 'paidWithoutStockAt'>;
  amountCents?: number;
}

export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export interface RevenueCategory {
  id: string;
  name: string;
}

export interface RevenueChartPoint {
  date: string;
  categoryCents: Record<string, number>;
  uncategorizedCents: number;
  appointmentsCents: number;
}

export interface RevenueChartData {
  granularity: 'day' | 'month';
  points: RevenueChartPoint[];
}

export interface ReportTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  appointmentsCents: number;
}

export type MonthlyReportTotals = ReportTotals & { month: string };

export interface SalesHistoryRow {
  id: string;
  type: 'PRODUCT' | 'APPOINTMENTS';
  date: string;
  customerEmail: string | null;
  description: string;
  customBlendEssenceNames: string[] | null;
  quantity: number;
  categoryId: string | null;
  categoryName: string | null;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export interface ReportData extends ReportDateRange {
  totals: ReportTotals;
  monthlyTotals: MonthlyReportTotals[];
  categories: RevenueCategory[];
  revenueChart: RevenueChartData;
  salesHistory: SalesHistoryRow[];
}

export interface MonthlyServiceDemand {
  month: string;
  appointments: number;
}
