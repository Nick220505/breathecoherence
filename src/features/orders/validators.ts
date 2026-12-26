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

const returnRequestTypeField = z.enum(['RETURN', 'EXCHANGE']);
const returnReasonField = z.string().trim().min(5).max(1000);

export const createReturnRequestSchema = z.object({
  type: returnRequestTypeField,
  reason: returnReasonField,
  items: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1)
    .refine(
      (items) =>
        new Set(items.map((item) => item.orderItemId)).size === items.length,
    ),
});

export type CreateReturnRequest = z.infer<typeof createReturnRequestSchema>;

export const returnRequestFormSchema = z.object({
  type: returnRequestTypeField,
  reason: returnReasonField,
  items: z
    .array(
      z
        .object({
          orderItemId: z.string().min(1),
          availableQuantity: z.number().int(),
          quantity: z.coerce.number<string | number>().int().min(0),
        })
        .refine((item) => item.quantity <= item.availableQuantity, {
          path: ['quantity'],
        }),
    )
    .refine((items) => items.some((item) => item.quantity > 0)),
});

export type ReturnRequestForm = z.infer<typeof returnRequestFormSchema>;
export type ReturnRequestFormInput = z.input<typeof returnRequestFormSchema>;

export const decideReturnRequestSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

export type DecideReturnRequest = z.infer<typeof decideReturnRequestSchema>;

const usStateField = z
  .string()
  .refine((state) => US_STATES.some(({ value }) => value === state));

export const checkoutSchema = z.object({
  name: z.string().min(2).max(255),
  email: z.email().max(255),
  address: z.string().min(5).max(500),
  city: z.string().min(2).max(255),
  state: usStateField,
  postalCode: z.string().regex(/^\d{5}(-\d{4})?$/),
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

export const paymentIntentRequestSchema = z.object({
  totalCents: z.number().int().min(0),
  items: checkoutItemsSchema,
  shippingDetails: z.object({
    name: z.string().max(255),
    email: z.email().max(255),
    address: z.string().max(500),
    city: z.string().max(255),
    state: usStateField,
    zipCode: z.string().max(20),
    orderNotes: z.string().max(1000).optional(),
  }),
});

export type PaymentIntentRequest = z.infer<typeof paymentIntentRequestSchema>;

export const checkoutRequestSchema = z.object({
  totalCents: z.number().int().min(0),
  items: checkoutItemsSchema,
  shippingDetails: checkoutSchema,
});

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
