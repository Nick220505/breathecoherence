import { z } from 'zod';

import { US_STATES } from '@/features/checkout/constants';
import { customBlendBaseEnum } from '@/features/products/validators';

import { MAX_CHECKOUT_LINES } from './constants';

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

const usStateField = z
  .string()
  .refine((state) => US_STATES.some(({ value }) => value === state));

export const checkoutSchema = z.object({
  name: z.string().trim().min(2).max(255),
  email: z.email().max(255),
  address: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(255),
  state: usStateField,
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}(-\d{4})?$/),
  orderNotes: z.string().max(1000).optional(),
});

export type Checkout = z.infer<typeof checkoutSchema>;

export const taxAddressSchema = checkoutSchema.pick({
  address: true,
  city: true,
  state: true,
  postalCode: true,
});

export type TaxAddress = z.infer<typeof taxAddressSchema>;

const checkoutItemsSchema = z
  .array(
    z.object({
      id: z.string().min(1),
      quantity: z.coerce.number().int().positive(),
      base: customBlendBaseEnum.optional(),
      customBlend: customBlendSelectionSchema.optional(),
    }),
  )
  .min(1)
  .max(MAX_CHECKOUT_LINES);

export const taxQuoteRequestSchema = z.object({
  items: checkoutItemsSchema,
  shippingAddress: taxAddressSchema,
});

export type TaxQuoteRequest = z.infer<typeof taxQuoteRequestSchema>;

export const checkoutRequestSchema = z.object({
  totalCents: z.number().int().min(0),
  items: checkoutItemsSchema,
  shippingDetails: checkoutSchema,
});

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
