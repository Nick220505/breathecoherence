import type { OrderStatus } from '@/features/orders/schema';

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
}

export interface RecentActivityData {
  id: string;
  type: 'order' | 'user';
  actorEmail: string | null;
  createdAt: string;
  status?: OrderStatus;
  amountCents?: number;
}

export type RevenueCategory =
  'essences' | 'geometry' | 'therapeuticAppointments';

export interface MonthlyRevenueData {
  month: string;
  essencesCents: number;
  geometryCents: number;
  appointmentsCents: number;
  taxCents: number;
  appointments: number;
}

export interface DailyRevenueData {
  date: string;
  essencesCents: number;
  geometryCents: number;
  appointmentsCents: number;
  taxCents: number;
  appointments: number;
}

export interface SalesHistoryRow {
  id: string;
  date: string;
  customerEmail: string | null;
  description: string;
  quantity: number;
  category: RevenueCategory;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export interface ReportData {
  dailyRevenue: DailyRevenueData[];
  monthlyRevenue: MonthlyRevenueData[];
  salesHistory: SalesHistoryRow[];
  totalRevenueCents: number;
  totalTaxCents: number;
}
