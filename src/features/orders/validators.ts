import { z } from 'zod';

import { orderStatusEnum } from './schema';

const customBlendSelectionSchema = z.object({
  base: z.enum(['brandy', 'water']),
  essenceIds: z
    .array(z.string().min(1))
    .min(2)
    .max(7)
    .refine((essenceIds) => new Set(essenceIds).size === essenceIds.length),
});

export const SALES_TAX_RATE = 0.06;

export function calculateCheckoutTotals(subtotal: number): {
  subtotal: number;
  tax: number;
  total: number;
  isTaxApplicable: boolean;
} {
  const tax = Number((subtotal * SALES_TAX_RATE).toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    tax,
    total: Number((subtotal + tax).toFixed(2)),
    isTaxApplicable: true,
  };
}

export const orderStatusSchema = z.enum(orderStatusEnum.enumValues);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderEditableStatusEnum = z.enum(['PENDING', 'PAID', 'SHIPPED']);
export type OrderEditableStatus = z.infer<typeof orderEditableStatusEnum>;

export const orderStatusUpdateSchema = z.object({
  id: z.string(),
  status: orderEditableStatusEnum,
});

export type OrderStatusUpdate = z.infer<typeof orderStatusUpdateSchema>;

export const createReturnRequestSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
});

export type CreateReturnRequest = z.infer<typeof createReturnRequestSchema>;

export const decideReturnRequestSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

export type DecideReturnRequest = z.infer<typeof decideReturnRequestSchema>;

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
        customBlend: customBlendSelectionSchema.optional(),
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

export const physicalOrderRequestSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        customBlend: customBlendSelectionSchema.optional(),
      }),
    )
    .min(1),
  shippingDetails: checkoutSchema,
});

export type PhysicalOrderRequest = z.infer<typeof physicalOrderRequestSchema>;
