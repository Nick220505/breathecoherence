import 'server-only';

import { db } from '@/lib/drizzle';

import { payments, type PaymentInsert } from './schema';

export const paymentRepository = {
  async create(data: PaymentInsert): Promise<void> {
    await db
      .insert(payments)
      .values(data)
      .onConflictDoNothing({ target: payments.providerPaymentId });
  },
};
