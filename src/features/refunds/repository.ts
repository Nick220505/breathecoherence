import 'server-only';

import {
  and,
  desc,
  eq,
  getTableColumns,
  isNull,
  ne,
  notExists,
  or,
  sql,
} from 'drizzle-orm';

import { payments } from '@/features/payments/schema';
import { db } from '@/lib/drizzle';

import { refunds, type Refund } from './schema';
import type {
  DashboardRefundInsert,
  ProviderRefundUpdate,
  RefundWithPayment,
} from './types';

const refundWithPaymentColumns = {
  ...getTableColumns(refunds),
  payment: {
    provider: payments.provider,
    providerPaymentId: payments.providerPaymentId,
  },
};

export const refundRepository = {
  findByOrder(orderId: string): Promise<RefundWithPayment[]> {
    return db
      .select(refundWithPaymentColumns)
      .from(refunds)
      .leftJoin(payments, eq(refunds.paymentId, payments.id))
      .where(eq(refunds.orderId, orderId))
      .orderBy(desc(refunds.createdAt));
  },

  findUnfinished(): Promise<RefundWithPayment[]> {
    return db
      .select(refundWithPaymentColumns)
      .from(refunds)
      .leftJoin(payments, eq(refunds.paymentId, payments.id))
      .where(
        and(
          ne(refunds.status, 'SUCCEEDED'),
          or(eq(refunds.status, 'FAILED'), isNull(refunds.providerRefundId)),
        ),
      )
      .orderBy(desc(refunds.createdAt));
  },

  async findById(id: string): Promise<RefundWithPayment | undefined> {
    const [refund] = await db
      .select(refundWithPaymentColumns)
      .from(refunds)
      .leftJoin(payments, eq(refunds.paymentId, payments.id))
      .where(eq(refunds.id, id));
    return refund;
  },

  async findByProviderRefundId(
    providerRefundId: string,
  ): Promise<Refund | undefined> {
    const [refund] = await db
      .select()
      .from(refunds)
      .where(eq(refunds.providerRefundId, providerRefundId));
    return refund;
  },

  async createFromDashboard(
    data: DashboardRefundInsert,
  ): Promise<Refund | undefined> {
    const [created] = await db
      .insert(refunds)
      .values(data)
      .onConflictDoNothing({ target: refunds.providerRefundId })
      .returning();
    return created;
  },

  async replaceFailedAttempt({
    paymentId,
    amountCents,
    providerRefundId,
  }: Omit<DashboardRefundInsert, 'orderId'>): Promise<Refund | undefined> {
    const failedRefund = db
      .select({ id: refunds.id })
      .from(refunds)
      .where(
        and(
          eq(refunds.paymentId, paymentId),
          eq(refunds.amountCents, amountCents),
          eq(refunds.status, 'FAILED'),
        ),
      )
      .orderBy(refunds.createdAt)
      .limit(1);
    const recordedRefund = db
      .select({ id: refunds.id })
      .from(refunds)
      .where(eq(refunds.providerRefundId, providerRefundId));
    const [replaced] = await db
      .update(refunds)
      .set({
        status: 'PENDING',
        attempt: sql`${refunds.attempt} + 1`,
        providerRefundId,
        failureReason: null,
      })
      .where(
        and(
          eq(refunds.id, failedRefund),
          eq(refunds.status, 'FAILED'),
          notExists(recordedRefund),
        ),
      )
      .returning();
    return replaced;
  },

  async recordProviderRefund({
    id,
    attempt,
    status,
    failureReason,
    providerRefundId,
  }: ProviderRefundUpdate): Promise<Refund | undefined> {
    const [updated] = await db
      .update(refunds)
      .set({ status, failureReason, providerRefundId })
      .where(
        and(
          eq(refunds.id, id),
          or(
            eq(refunds.providerRefundId, providerRefundId),
            and(isNull(refunds.providerRefundId), eq(refunds.attempt, attempt)),
          ),
          status === 'FAILED'
            ? ne(refunds.status, 'FAILED')
            : eq(refunds.status, 'PENDING'),
        ),
      )
      .returning();
    return updated;
  },

  async recordRejection({
    id,
    attempt,
    failureReason,
  }: Pick<Refund, 'id' | 'attempt' | 'failureReason'>): Promise<void> {
    await db
      .update(refunds)
      .set({ status: 'FAILED', failureReason })
      .where(
        and(
          eq(refunds.id, id),
          eq(refunds.attempt, attempt),
          eq(refunds.status, 'PENDING'),
        ),
      );
  },

  async restart(id: string): Promise<Refund | undefined> {
    const [restarted] = await db
      .update(refunds)
      .set({
        status: 'PENDING',
        attempt: sql`${refunds.attempt} + 1`,
        providerRefundId: null,
        failureReason: null,
      })
      .where(and(eq(refunds.id, id), eq(refunds.status, 'FAILED')))
      .returning();
    return restarted;
  },

  async completeByHand(id: string): Promise<Refund | undefined> {
    const [completed] = await db
      .update(refunds)
      .set({
        status: 'SUCCEEDED',
        attempt: sql`${refunds.attempt} + 1`,
        paymentId: null,
        providerRefundId: null,
        failureReason: null,
      })
      .where(
        and(
          eq(refunds.id, id),
          or(
            eq(refunds.status, 'FAILED'),
            and(eq(refunds.status, 'PENDING'), isNull(refunds.paymentId)),
          ),
        ),
      )
      .returning();
    return completed;
  },
};
