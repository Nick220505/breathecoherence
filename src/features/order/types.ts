import type { Order, OrderItem } from './schema';

export type OrderWithUser = {
  id: string;
  total: number;
  status: 'PENDING' | 'PAID' | 'SHIPPED';
  createdAt: Date;
  user: string | null;
  itemCount: number;
};

export type OrderWithItems = Order & {
  items: OrderItem[];
};

export type OrderItemWithProduct = OrderItem & {
  product: {
    id: string;
    name: string;
    description: string;
    price: number;
    imageBase64: string | null;
    categoryId: string;
  } | null;
};

export type OrderWithItemsAndProducts = Order & {
  items: OrderItemWithProduct[];
};
