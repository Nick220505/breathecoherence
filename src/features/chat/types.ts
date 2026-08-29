import type { ProductSummary } from '@/features/product/validators';

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  id: string;
  products?: ProductSummary[];
}
