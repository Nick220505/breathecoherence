import type { AvailableAppointmentSlot } from '@/features/appointments/types';
import type { OrderStatus, PaymentMethod } from '@/features/orders/schema';
import type { ProductSummary } from '@/features/products/validators';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  id: string;
  products?: ProductSummary[];
}

export interface ChatOrderSummary {
  id: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod | null;
  createdAt: string;
}

export interface ChatContext {
  availableAppointments: AvailableAppointmentSlot[] | null;
  customerOrders: ChatOrderSummary[] | null;
  isAuthenticatedCustomer: boolean;
}
