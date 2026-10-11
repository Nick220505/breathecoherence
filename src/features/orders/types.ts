import type {
  Order,
  OrderItem,
  ReturnRequest,
  ReturnRequestStatus,
} from './schema';
import type { Product } from '@/features/products/schema';
import type { OrderStatus } from './validators';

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

export interface CreateOrderItem {
  productId: string | null;
  productName: string;
  productDescription: string | null;
  productImageBase64: string | null;
  customBlendEssenceIds: string[] | null;
  quantity: number;
  price: number;
}

export interface ReturnRequestNotification {
  id: string;
  type: 'RETURN_REQUEST';
  orderId: string;
  status: ReturnRequestStatus;
  reason: string;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
}

export interface OrderNotification {
  id: string;
  type: 'ORDER';
  orderId: string;
  status: Order['status'];
  createdAt: string;
}

export type Notification = ReturnRequestNotification | OrderNotification;

export type ReturnRequestWithCustomer = ReturnRequest & {
  customerName: string | null;
  customerEmail: string;
};
export type EmailOrderItem = {
  name: string;
  price: number;
  quantity: number;
};

export type ShippingAddress = {
  address: string;
  city: string;
  state: string;
  zipCode: string;
};

export type OrderConfirmationEmailData = {
  orderId: string;
  customerName: string;
  customerEmail: string;
  items: EmailOrderItem[];
  total: number;
  shippingAddress?: ShippingAddress;
};

export type OrderDetails = {
  orderId: string;
  status: OrderStatus;
  amount: number;
  paymentIntentId: string;
};

export type PaymentDetails = {
  paymentIntentId: string;
  orderId: string;
  status: string;
  amount: number;
};

export type CheckoutConfirmation = {
  orderId: string;
  status: string;
  amount: number;
  paymentIntentId?: string;
};
