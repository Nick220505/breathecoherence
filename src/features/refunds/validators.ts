import { z } from 'zod';

export const refundActionSchema = z.object({
  action: z.enum(['RETRY', 'MARK_AS_REFUNDED']),
});
export type RefundAction = z.infer<typeof refundActionSchema>;

export const stripeRefundMetadataSchema = z.object({
  refundId: z.string().min(1),
  attempt: z.coerce.number().int().positive(),
});
