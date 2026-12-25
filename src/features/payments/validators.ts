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

export const paypalWebhookSignatureSchema = z
  .object({
    'paypal-auth-algo': z.string().min(1),
    'paypal-cert-url': z.string().min(1),
    'paypal-transmission-id': z.string().min(1),
    'paypal-transmission-sig': z.string().min(1),
    'paypal-transmission-time': z.string().min(1),
  })
  .transform((headers) => ({
    authAlgorithm: headers['paypal-auth-algo'],
    certificateUrl: headers['paypal-cert-url'],
    transmissionId: headers['paypal-transmission-id'],
    transmissionSignature: headers['paypal-transmission-sig'],
    transmissionTime: headers['paypal-transmission-time'],
  }));
export type PayPalWebhookSignature = z.infer<
  typeof paypalWebhookSignatureSchema
>;

export const paypalWebhookEventSchema = z.object({
  event_type: z.string().min(1),
  resource: z.object({
    id: z.string().min(1),
    supplementary_data: z
      .object({
        related_ids: z
          .object({ order_id: z.string().min(1).optional() })
          .optional(),
      })
      .optional(),
  }),
});
export type PayPalWebhookEvent = z.infer<typeof paypalWebhookEventSchema>;
