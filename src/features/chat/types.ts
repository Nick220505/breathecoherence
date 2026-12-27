import type { Locale } from 'next-intl';

import type { AvailableAppointmentSlot } from '@/features/appointments/types';
import type { Category } from '@/features/categories/schema';
import type { OrderStatus, PaymentMethod } from '@/features/orders/schema';
import type { CatalogProduct } from '@/features/products/types';

export interface RecommendedProduct {
  id: string;
  name: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
  category: Pick<Category, 'name' | 'slug'> | null;
}

export interface ChatResponse {
  response: string;
  recommendedProducts: RecommendedProduct[];
}

export interface ChatTextEvent {
  type: 'text';
  text: string;
}

export interface ChatAnswerEvent {
  type: 'answer';
  answer: ChatResponse;
}

export type ChatEvent = ChatTextEvent | ChatAnswerEvent;

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  id: string;
  isError?: boolean;
  isUnfinished?: boolean;
  products?: RecommendedProduct[];
}

export interface ChatOrderSummary {
  id: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  paidWithoutStockAt: Date | null;
  createdAt: Date;
}

export interface ChatCustomerOrders {
  latest: ChatOrderSummary[];
  hasOlderOrders: boolean;
}

export interface ChatVisitor {
  customerId?: string;
  userId?: string;
  ipAddress: string;
}

export interface ChatUsageEntry {
  sender: string;
  now: Date;
  periodStart: Date;
}

export interface ChatContext {
  locale: Locale;
  now: Date;
  products: CatalogProduct[];
  availableAppointments: AvailableAppointmentSlot[] | null;
  isAuthenticatedCustomer: boolean;
  customerOrders: ChatCustomerOrders | null;
}
