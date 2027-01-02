import 'server-only';

import type Stripe from 'stripe';

import { activityService } from '@/features/activity/service';
import type { Payment } from '@/features/payments/schema';
import { reportError } from '@/lib/error-alerts';
import { paypal } from '@/lib/paypal';

import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
  RefundRejectedError,
} from './errors';
import { toOrderRefund } from './mappers';
import {
  requestProviderRefund,
  toPayPalProviderRefund,
  toStripeProviderRefund,
} from './provider';
import { refundRepository } from './repository';
import type {
  DashboardRefund,
  OrderRefund,
  ProviderRefundUpdate,
  RefundToSend,
} from './types';
import { stripeRefundMetadataSchema, type RefundAction } from './validators';

export const refundService = {
  async getByOrder(orderId: string): Promise<OrderRefund[]> {
    const refunds = await refundRepository.findByOrder(orderId);
    return refunds.map(toOrderRefund);
  },

  async getUnfinished(): Promise<OrderRefund[]> {
    const refunds = await refundRepository.findUnfinished();
    return refunds.map(toOrderRefund);
  },

  async getById(id: string): Promise<OrderRefund> {
    const refund = await refundRepository.findById(id);
    if (!refund) throw new RefundNotFoundError();
    return toOrderRefund(refund);
  },

  async send(id: string): Promise<OrderRefund> {
    const refund = await refundRepository.findById(id);
    if (!refund) throw new RefundNotFoundError();
    if (refund.status !== 'PENDING' || !refund.payment)
      return toOrderRefund(refund);

    await requestAndRecord({ ...refund, ...refund.payment });

    const sentRefund = await this.getById(id);
    return sentRefund;
  },

  async applyAction(
    id: string,
    { action }: RefundAction,
    staffId: string,
  ): Promise<OrderRefund> {
    const refund = await this.getById(id);
    const activity = {
      staffId,
      entityId: refund.orderId,
      newValue: refund.amountCents,
    };

    if (action === 'MARK_AS_REFUNDED') {
      const completedRefund = await refundRepository.completeByHand(id);
      if (!completedRefund) throw new RefundActionNotAllowedError();
      await activityService.record({
        action: 'REFUND_MARKED_AS_REFUNDED',
        ...activity,
      });
      const refundByHand = await this.getById(id);
      return refundByHand;
    }

    if (refund.status === 'SUCCEEDED' || !refund.provider)
      throw new RefundActionNotAllowedError();
    if (refund.status === 'FAILED') await refundRepository.restart(id);

    const retriedRefund = await this.send(id);
    await activityService.record({ action: 'REFUND_RETRIED', ...activity });
    return retriedRefund;
  },

  async recordStripeRefund(
    stripeRefund: Stripe.Refund,
    payment: Payment | undefined,
  ): Promise<void> {
    const providerRefund = toStripeProviderRefund(stripeRefund);
    const { success, data } = stripeRefundMetadataSchema.safeParse(
      stripeRefund.metadata,
    );
    if (success) {
      await recordProviderRefund({
        id: data.refundId,
        attempt: data.attempt,
        ...providerRefund,
      });
      return;
    }

    if (!payment) return;
    await recordDashboardRefund({
      payment,
      amountCents: stripeRefund.amount,
      providerRefund,
    });
  },

  async recordPayPalRefund(
    paypalRefundId: string,
    payment: Payment | undefined,
  ): Promise<void> {
    const refund =
      await refundRepository.findByProviderRefundId(paypalRefundId);
    if (!refund && !payment) return;

    const paypalRefund = await paypal.getRefund(paypalRefundId);
    const providerRefund = toPayPalProviderRefund(paypalRefund);
    if (refund) {
      await recordProviderRefund({
        id: refund.id,
        attempt: refund.attempt,
        ...providerRefund,
      });
      return;
    }

    const { amountCents, customId } = paypalRefund;
    const sentRefund = customId && (await refundRepository.findById(customId));
    if (sentRefund || !payment || !amountCents) return;
    await recordDashboardRefund({ payment, amountCents, providerRefund });
  },
};

const recordDashboardRefund = async ({
  payment: { id: paymentId, orderId },
  amountCents,
  providerRefund,
}: DashboardRefund): Promise<void> => {
  const { providerRefundId } = providerRefund;
  const refundInput = { orderId, paymentId, amountCents, providerRefundId };
  const refund =
    (await refundRepository.findByProviderRefundId(providerRefundId)) ??
    (await refundRepository.replaceFailedAttempt(refundInput)) ??
    (await refundRepository.createFromDashboard(refundInput)) ??
    (await refundRepository.findByProviderRefundId(providerRefundId));
  if (!refund) return;

  await recordProviderRefund({
    id: refund.id,
    attempt: refund.attempt,
    ...providerRefund,
  });
};

const recordProviderRefund = async (
  update: ProviderRefundUpdate,
): Promise<void> => {
  const recordedRefund = await refundRepository.recordProviderRefund(update);
  if (recordedRefund?.status === 'FAILED')
    reportError(
      `Refund ${update.id} failed: ${update.failureReason}. Review it in the order details.`,
    );
};

const requestAndRecord = async (refund: RefundToSend): Promise<void> => {
  const { id, attempt } = refund;
  try {
    const providerRefund = await requestProviderRefund(refund);
    await recordProviderRefund({ id, attempt, ...providerRefund });
  } catch (error) {
    reportError(`Refund ${id} was not completed:`, error);
    if (error instanceof RefundRejectedError)
      await refundRepository.recordRejection({
        id,
        attempt,
        failureReason: error.reason,
      });
  }
};
