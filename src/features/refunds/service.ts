import 'server-only';

import type Stripe from 'stripe';

import { activityService } from '@/features/activity/service';
import { reportError } from '@/lib/error-alerts';

import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
  RefundRejectedError,
} from './errors';
import { toOrderRefund } from './mappers';
import {
  getPayPalProviderRefund,
  requestProviderRefund,
  toStripeProviderRefund,
} from './provider';
import { refundRepository } from './repository';
import type { OrderRefund, ProviderRefundUpdate, RefundToSend } from './types';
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

  async recordStripeRefund(stripeRefund: Stripe.Refund): Promise<void> {
    const { success, data } = stripeRefundMetadataSchema.safeParse(
      stripeRefund.metadata,
    );
    if (!success) return;

    await recordProviderRefund({
      id: data.refundId,
      attempt: data.attempt,
      ...toStripeProviderRefund(stripeRefund),
    });
  },

  async recordPayPalRefund(paypalRefundId: string): Promise<void> {
    const refund =
      await refundRepository.findByProviderRefundId(paypalRefundId);
    if (!refund) return;

    const providerRefund = await getPayPalProviderRefund(paypalRefundId);
    await recordProviderRefund({
      id: refund.id,
      attempt: refund.attempt,
      ...providerRefund,
    });
  },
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
