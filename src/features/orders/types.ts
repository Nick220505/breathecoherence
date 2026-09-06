import type { Order, OrderItem } from './schema';
import type { Product } from '@/features/products/schema';

export type OrderWithUser = Pick<
  Order,
  'id' | 'total' | 'status' | 'createdAt'
> & {
  user: string | null;
  itemCount: number;
};

export type OrderWithItems = Order & {
  items: OrderItem[];
};

export type OrderItemWithProduct = OrderItem & {
  product: Pick<
    Product,
    'id' | 'name' | 'description' | 'price' | 'imageBase64' | 'categoryId'
  > | null;
};

export type OrderWithItemsAndProducts = Order & {
  items: OrderItemWithProduct[];
};
