import { z } from 'zod';

import { customBlendBaseEnum } from '@/features/products/validators';

const customBlendSelectionSchema = z.object({
  base: customBlendBaseEnum,
  essenceIds: z
    .array(z.string().min(1))
    .min(2)
    .max(7)
    .refine((essenceIds) => new Set(essenceIds).size === essenceIds.length),
});

export const orderEditableStatusEnum = z.enum(['PAID', 'SHIPPED', 'CANCELLED']);
export type OrderEditableStatus = z.infer<typeof orderEditableStatusEnum>;

export const orderStatusUpdateSchema = z.object({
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
  name: z.string().min(2).max(255),
  email: z.email().max(255),
  address: z.string().min(5).max(500),
  city: z.string().min(2).max(255),
  state: z.string().min(2).max(255),
  postalCode: z.string().regex(/^\d{5}(-\d{4})?$/),
  orderNotes: z.string().max(1000).optional(),
});

export type Checkout = z.infer<typeof checkoutSchema>;

export const paymentIntentRequestSchema = z.object({
  amountCents: z.number().int().min(0),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        priceCents: z.number().int().min(0),
        quantity: z.coerce.number().int().positive(),
        customBlend: customBlendSelectionSchema.optional(),
      }),
    )
    .min(1),
  shippingDetails: z.object({
    name: z.string().max(255),
    email: z.email().max(255),
    address: z.string().max(500),
    city: z.string().max(255),
    state: z.string().max(255),
    zipCode: z.string().max(20),
    orderNotes: z.string().max(1000).optional(),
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
