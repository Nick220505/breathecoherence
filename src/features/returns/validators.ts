import { z } from 'zod';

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
