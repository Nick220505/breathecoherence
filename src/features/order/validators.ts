import { z } from 'zod';

export const orderStatusEnum = z.enum(['PENDING', 'PAID', 'SHIPPED']);

export type OrderStatus = z.infer<typeof orderStatusEnum>;

export const orderStatusUpdateSchema = z.object({
  id: z.string(),
  status: orderStatusEnum,
});

export type OrderStatusUpdate = z.infer<typeof orderStatusUpdateSchema>;

export const checkoutSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  address: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  postalCode: z.string().regex(/^\d{5}(-\d{4})?$/),
  orderNotes: z.string().optional(),
});

export type Checkout = z.infer<typeof checkoutSchema>;

export const orderSummarySchema = z.object({
  id: z.string(),
  total: z.number(),
  status: orderStatusEnum,
  createdAt: z.date(),
  user: z.string().nullable(),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const orderItemSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  productId: z.string(),
  quantity: z.number(),
  price: z.number(),
});

export type OrderItem = z.infer<typeof orderItemSchema>;

export const orderItemWithProductSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  productId: z.string(),
  quantity: z.number(),
  price: z.number(),
  product: z
    .object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      price: z.number(),
      imageBase64: z.string().nullable(),
      categoryId: z.string(),
    })
    .nullable(),
});

export type OrderItemWithProduct = z.infer<typeof orderItemWithProductSchema>;

export const orderDetailSchema = z.object({
  id: z.string(),
  userId: z.string(),
  total: z.number(),
  status: orderStatusEnum,
  createdAt: z.date(),
  updatedAt: z.date(),
  items: z.array(orderItemWithProductSchema),
});

export type OrderDetail = z.infer<typeof orderDetailSchema>;

export const orderDetailWithItemsSchema = z.object({
  id: z.string(),
  userId: z.string(),
  total: z.number(),
  status: orderStatusEnum,
  createdAt: z.date(),
  updatedAt: z.date(),
  items: z.array(orderItemSchema),
});

export type OrderDetailWithItems = z.infer<typeof orderDetailWithItemsSchema>;

// Email related schemas
export const emailOrderItemSchema = z.object({
  name: z.string(),
  price: z.number(),
  quantity: z.number(),
});

export type EmailOrderItem = z.infer<typeof emailOrderItemSchema>;

export const shippingAddressSchema = z.object({
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zipCode: z.string(),
});

export type ShippingAddress = z.infer<typeof shippingAddressSchema>;

export const orderConfirmationEmailDataSchema = z.object({
  orderId: z.string(),
  customerName: z.string(),
  customerEmail: z.string(),
  items: z.array(emailOrderItemSchema),
  total: z.number(),
  shippingAddress: shippingAddressSchema.optional(),
});

export type OrderConfirmationEmailData = z.infer<
  typeof orderConfirmationEmailDataSchema
>;

export const orderDetailsSchema = z.object({
  orderId: z.string(),
  status: z.string(),
  amount: z.number(),
  paymentIntentId: z.string(),
});

export type OrderDetails = z.infer<typeof orderDetailsSchema>;
