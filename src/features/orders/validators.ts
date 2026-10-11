import { z } from 'zod';
import { orderStatusEnum } from './schema';

export const orderStatusSchema = z.enum(orderStatusEnum.enumValues);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderStatusUpdateSchema = z.object({
  id: z.string(),
  status: orderStatusSchema,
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

export const paymentIntentRequestSchema = z.object({
  amount: z.coerce.number().min(0),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        price: z.coerce.number().min(0),
        quantity: z.coerce.number().int().positive(),
      }),
    )
    .min(1),
  shippingDetails: z.object({
    name: z.string(),
    email: z.email(),
    address: z.string(),
    city: z.string(),
    state: z.string(),
    zipCode: z.string(),
  }),
});

export type PaymentIntentRequest = z.infer<typeof paymentIntentRequestSchema>;
