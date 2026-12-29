import 'server-only';

import { desc, eq } from 'drizzle-orm';

import { payments } from '@/features/payments/schema';
import type { Transaction } from '@/lib/drizzle';

import { refunds, type Refund } from './schema';

/** Part of the transaction that gives the money back, so neither is saved alone. */
export async function createRefund(
  tx: Transaction,
  refund: Pick<Refund, 'orderId' | 'returnRequestId' | 'amountCents'>,
): Promise<string | null> {
  if (refund.amountCents === 0) return null;

  const [payment] = await tx
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.orderId, refund.orderId))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  const [createdRefund] = await tx
    .insert(refunds)
    .values({ ...refund, paymentId: payment?.id ?? null })
    .returning({ id: refunds.id });
  return createdRefund.id;
}
