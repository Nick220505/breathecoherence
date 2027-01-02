import 'server-only';

import { eq } from 'drizzle-orm';

import { db } from '@/lib/drizzle';

import { payments, type Payment, type PaymentInsert } from './schema';

export const paymentRepository = {
  async findByProviderPaymentId(
    providerPaymentId: string,
  ): Promise<Payment | undefined> {
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerPaymentId, providerPaymentId));
    return payment;
  },

  async create(data: PaymentInsert): Promise<Payment | undefined> {
    const [created] = await db
      .insert(payments)
      .values(data)
      .onConflictDoNothing({ target: payments.providerPaymentId })
      .returning();
    return created;
  },
};
