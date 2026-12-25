import { z } from 'zod';

export const accessTokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().int().positive(),
});

export const createdOrderSchema = z.object({
  id: z.string().min(1),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  purchase_units: z
    .array(
      z.object({
        custom_id: z.string().min(1).optional(),
        amount: z
          .object({
            currency_code: z.string().min(1),
            value: z.string().regex(/^\d+(\.\d+)?$/),
          })
          .optional(),
        payments: z
          .object({
            captures: z
              .array(
                z.object({
                  id: z.string().min(1),
                  status: z.string().min(1).optional(),
                  amount: z.object({ value: z.coerce.number().positive() }),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .min(1),
  payer: z
    .object({
      email_address: z.string().min(1),
      name: z.object({ given_name: z.string().min(1) }).optional(),
      address: z
        .object({
          address_line_1: z.string().min(1).optional(),
          admin_area_1: z.string().min(1).optional(),
          admin_area_2: z.string().min(1).optional(),
          postal_code: z.string().min(1).optional(),
        })
        .optional(),
    })
    .optional(),
});

export const refundSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  custom_id: z.string().min(1).optional(),
  amount: z.object({ value: z.coerce.number().positive() }).optional(),
});

export const webhookVerificationSchema = z.object({
  verification_status: z.string().min(1),
});

export const apiErrorResponseSchema = z.object({
  message: z.string().min(1).optional(),
  error_description: z.string().min(1).optional(),
  details: z
    .array(
      z.object({
        issue: z.string().min(1).optional(),
        description: z.string().min(1).optional(),
      }),
    )
    .optional(),
});
