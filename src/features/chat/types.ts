import type { ProductSummary } from '@/features/products/validators';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  id: string;
  products?: ProductSummary[];
}
