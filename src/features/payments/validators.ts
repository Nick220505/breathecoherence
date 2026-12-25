import { z } from 'zod';

export const paymentIntentMetadataSchema = z.object({
  orderId: z.string().min(1),
  userId: z.string().optional(),
  customerEmail: z.string().optional(),
  customerName: z.string().optional(),
  customerAddress: z.string().optional(),
  customerCity: z.string().optional(),
  customerState: z.string().optional(),
  customerZipCode: z.string().optional(),
  locale: z.string().optional(),
});
export type PaymentIntentMetadata = z.infer<typeof paymentIntentMetadataSchema>;

export const capturePayPalOrderRequestSchema = z.object({
  paypalOrderId: z
    .string()
    .max(64)
    .regex(/^[A-Za-z0-9-]+$/),
});
export type CapturePayPalOrderRequest = z.infer<
  typeof capturePayPalOrderRequestSchema
>;
