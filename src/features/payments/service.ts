import 'server-only';

import type { Locale } from 'next-intl';
import type Stripe from 'stripe';

import { hasPermission } from '@/features/auth/permissions';
import { CARD_PAYMENT_CURRENCY } from '@/features/checkout/constants';
import { getOrderReceipt } from '@/features/checkout/pricing';
import type { CheckoutConfirmation } from '@/features/checkout/types';
import {
  OrderEmailSendFailedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { toShippingAddress } from '@/features/orders/mappers';
import { orderService } from '@/features/orders/service';
import type {
  AbandonedOrder,
  OrderWithItemsAndProducts,
  ShippingAddress,
  UnpaidOrdersRunResult,
} from '@/features/orders/types';
import { InsufficientStockError } from '@/features/products/errors';
import { refundService } from '@/features/refunds/service';
import { userService } from '@/features/users/service';
import { reportError } from '@/lib/error-alerts';
import { resolveLocale } from '@/lib/locale';
import { formatMoney, toCents } from '@/lib/money';
import { paypal } from '@/lib/paypal';
import { PAYPAL_CURRENCY } from '@/lib/paypal/constants';
import { PayPalApiError } from '@/lib/paypal/errors';
import type { PayPalCapture, PayPalOrder } from '@/lib/paypal/types';
import { stripe } from '@/lib/stripe';

import {
  InvalidWebhookSignatureError,
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
  PayPalCaptureFailedError,
  PayPalPaymentDeclinedError,
  PayPalWebhookIdMissingError,
  StripeWebhookSecretMissingError,
} from './errors';
import { paymentRepository } from './repository';
import type { Payment, PaymentInsert } from './schema';
import type {
  CardPayment,
  OrderEmailRecipient,
  OrderOutcome,
  PaymentDetails,
  PaymentDispute,
  PaymentRequester,
  PayPalCaptureConfirmation,
} from './types';
import {
  type PaymentIntentMetadata,
  paymentIntentMetadataSchema,
  type PayPalCaptureResource,
  paypalCaptureResourceSchema,
  type PayPalDisputeResource,
  paypalDisputeResourceSchema,
  type PayPalRefundResource,
  paypalRefundResourceSchema,
  paypalWebhookEventSchema,
  type PayPalWebhookSignature,
} from './validators';

const PAYMENT_INTENT_SEARCH_SECONDS = 10 * 60;

export const paymentService = {
  async getPaymentDetails(
    paymentIntentId: string,
    requester: PaymentRequester,
  ): Promise<PaymentDetails> {
    const { paymentIntent, metadata } = await getCardPayment(
      paymentIntentId,
      requester,
    );
    const order = await orderService.getById(metadata.orderId);
    return toPaymentDetails(paymentIntent, order);
  },

  async confirmCardPayment(
    paymentIntentId: string,
    requester: PaymentRequester,
  ): Promise<PaymentDetails> {
    const { paymentIntent, metadata } = await getCardPayment(
      paymentIntentId,
      requester,
    );

    if (paymentIntent.status === 'succeeded') {
      const paidOrder = await confirmCardPayment(
        paymentIntent,
        metadata.orderId,
      );

      try {
        await this.sendCardConfirmationEmail(paidOrder, metadata);
      } catch (error) {
        if (!(error instanceof OrderEmailSendFailedError)) throw error;
        reportError('Card order confirmation email failed:', error);
      }
    }

    const order = await orderService.getById(metadata.orderId);
    return toPaymentDetails(paymentIntent, order);
  },

  async capturePayPalOrder(
    paypalOrderId: string,
    { id: requesterId, role }: PaymentRequester,
    locale: Locale,
  ): Promise<CheckoutConfirmation> {
    const paypalOrder = await paypal.getOrder(paypalOrderId);
    if (!paypalOrder.orderId) throw new PaymentOrderNotFoundError();

    const order = await orderService.getById(paypalOrder.orderId);
    if (
      !hasPermission(role, { payment: ['manage-all'] }) &&
      order.userId !== requesterId
    )
      throw new PaymentAccessDeniedError();

    if (!isExactPayPalAmount(paypalOrder, order)) {
      reportAmountMismatch(paypalOrder, order.id);
      throw new PaymentAmountMismatchError();
    }

    let capture = paypalOrder.capture;
    if (paypalOrder.status !== 'COMPLETED') {
      if (paypalOrder.status !== 'APPROVED' || order.status !== 'PENDING')
        throw new PayPalCaptureFailedError();

      const capturedOrder = await capturePayPalPayment(paypalOrderId, order.id);
      if (capturedOrder.status !== 'COMPLETED')
        throw new PayPalCaptureFailedError();
      capture = capturedOrder.capture;
    }
    if (capture?.isDeclined) throw new PayPalPaymentDeclinedError();

    try {
      if (!capture)
        reportError(
          `PayPal did not return the capture of order ${order.id}; a refund will have to be made by hand.`,
        );
      const paidOrder = capture
        ? await confirmPayment(toPayPalPayment(capture, order.id))
        : await orderService.confirmOnlinePayment(order.id);
      await this.sendPayPalConfirmationEmail(paidOrder, paypalOrder, locale);

      const confirmation: CheckoutConfirmation = {
        orderId: paidOrder.id,
        status: paidOrder.status,
        amountCents: paidOrder.totalCents,
      };
      return confirmation;
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        reportError(
          `Insufficient stock for paid PayPal capture on order ${order.id}; Manual refund review required.`,
        );
      }
      throw error;
    }
  },

  async sendCardConfirmationEmail(
    order: OrderWithItemsAndProducts,
    metadata: PaymentIntentMetadata,
  ): Promise<void> {
    if (order.status === 'CANCELLED') return;

    const { customerAddress, customerCity, customerState, customerZipCode } =
      metadata;
    const metadataAddress: ShippingAddress | undefined =
      customerAddress && customerCity && customerState && customerZipCode
        ? {
            address: customerAddress,
            city: customerCity,
            state: customerState,
            zipCode: customerZipCode,
          }
        : undefined;
    const recipient = getEmailRecipient(order, {
      customerName: metadata.customerName,
      customerEmail: metadata.customerEmail,
      shippingAddress: metadataAddress,
    });
    if (!recipient.customerEmail) {
      reportError(
        `No customer email available for card order ${order.id}; the confirmation email was skipped. Manual review required.`,
      );
      return;
    }

    await orderService.sendOrderConfirmationEmail({
      orderId: order.id,
      customerName: recipient.customerName,
      customerEmail: recipient.customerEmail,
      shippingAddress: recipient.shippingAddress,
      locale: resolveLocale(metadata.locale),
    });
  },

  async sendPayPalConfirmationEmail(
    order: OrderWithItemsAndProducts,
    payerInfo: PayPalOrder,
    locale: Locale,
  ): Promise<void> {
    if (order.status === 'CANCELLED') return;

    const recipient = getEmailRecipient(order, {
      customerName: payerInfo.payerName,
      customerEmail: payerInfo.payerEmail,
      shippingAddress: buildPayerShippingAddress(payerInfo),
    });

    if (!recipient.customerEmail) {
      reportError(
        `No customer email available for PayPal order ${payerInfo.id}; confirmation email for order ${order.id} was skipped. Manual review required.`,
      );
      return;
    }

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId: order.id,
        customerName: recipient.customerName,
        customerEmail: recipient.customerEmail,
        shippingAddress: recipient.shippingAddress,
        locale,
      });
    } catch (error) {
      if (!(error instanceof OrderEmailSendFailedError)) throw error;
      reportError('PayPal order confirmation email failed:', error);
    }
  },

  async processWebhook(payload: string, signature: string): Promise<void> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) throw new StripeWebhookSecretMissingError();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (error) {
      console.warn('Webhook signature verification failed:', error);
      throw new InvalidWebhookSignatureError();
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentIntentSucceeded(event.data.object);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentIntentFailed(event.data.object);
        break;
      case 'refund.created':
      case 'refund.updated':
      case 'refund.failed':
        await this.handleStripeRefund(event.data.object);
        break;
      case 'charge.dispute.created':
        await this.handleStripeDispute(event.data.object);
        break;
      default:
        break;
    }
  },

  async processPayPalWebhook(
    payload: string,
    signature: PayPalWebhookSignature,
  ): Promise<void> {
    const webhookId = process.env.PAYPAL_WEBHOOK_ID;

    if (!webhookId) throw new PayPalWebhookIdMissingError();

    const isAuthentic = await paypal.isWebhookAuthentic({
      ...signature,
      webhookId,
      body: payload,
    });
    if (!isAuthentic) {
      console.warn('PayPal webhook signature verification failed');
      throw new InvalidWebhookSignatureError();
    }

    const { event_type: eventType, resource } = paypalWebhookEventSchema.parse(
      JSON.parse(payload),
    );

    switch (eventType) {
      case 'PAYMENT.CAPTURE.COMPLETED':
        await this.handlePayPalCaptureCompleted(
          paypalCaptureResourceSchema.parse(resource),
        );
        break;
      case 'PAYMENT.CAPTURE.REFUNDED':
      case 'PAYMENT.REFUND.FAILED':
        await this.handlePayPalRefund(
          paypalRefundResourceSchema.parse(resource),
        );
        break;
      case 'CUSTOMER.DISPUTE.CREATED':
        await this.handlePayPalDispute(
          paypalDisputeResourceSchema.parse(resource),
        );
        break;
      default:
        break;
    }
  },

  async handlePaymentIntentSucceeded(
    paymentIntent: Stripe.PaymentIntent,
  ): Promise<void> {
    const { success, data: metadata } = paymentIntentMetadataSchema.safeParse(
      paymentIntent.metadata,
    );

    if (!success) {
      reportError(`Invalid metadata on payment intent ${paymentIntent.id}`);
      return;
    }

    try {
      const order = await confirmCardPayment(paymentIntent, metadata.orderId);
      await this.sendCardConfirmationEmail(order, metadata);
    } catch (error) {
      if (error instanceof PaymentAmountMismatchError) return;
      if (error instanceof OrderNotFoundError) {
        reportError(
          `Stripe payment succeeded for missing order ${metadata.orderId} (payment intent ${paymentIntent.id}); manual review required.`,
        );
        return;
      }
      if (error instanceof InsufficientStockError) {
        reportError(
          `Insufficient stock for paid order ${metadata.orderId}; no confirmation email sent. Manual refund review required.`,
        );
        return;
      }
      throw error;
    }
  },

  async handlePaymentIntentFailed(
    paymentIntent: Stripe.PaymentIntent,
  ): Promise<void> {
    const { success } = paymentIntentMetadataSchema.safeParse(
      paymentIntent.metadata,
    );

    if (!success) {
      reportError(`Invalid metadata on payment intent ${paymentIntent.id}`);
    }
  },

  async settleUnpaidOrders(): Promise<UnpaidOrdersRunResult> {
    const runResult: UnpaidOrdersRunResult = {
      recoveredOrders: 0,
      cancelledOrders: 0,
      failedOrders: 0,
    };
    const settle = async (settleOrder: () => Promise<OrderOutcome>) => {
      try {
        const outcome = await settleOrder();
        if (outcome === 'recovered') runResult.recoveredOrders += 1;
        if (outcome === 'cancelled') runResult.cancelledOrders += 1;
      } catch (error) {
        runResult.failedOrders += 1;
        reportError('An unpaid order could not be settled:', error);
      }
    };

    const paidPendingIds = await orderService.getPaidPendingIds();
    for (const id of paidPendingIds) await settle(() => applyPayment(id));

    const abandonedOrders = await orderService.getAbandoned();
    for (const order of abandonedOrders)
      await settle(() =>
        order.paymentMethod === 'CARD'
          ? settleCardOrder(order)
          : settlePayPalOrder(order),
      );

    return runResult;
  },

  async handleStripeRefund(refund: Stripe.Refund): Promise<void> {
    const payment = await findPayment(getPaymentIntentId(refund));
    await refundService.recordStripeRefund(refund, payment);
  },

  async handleStripeDispute(dispute: Stripe.Dispute): Promise<void> {
    const { due_by: dueBy } = dispute.evidence_details;
    await reportDispute({
      id: dispute.id,
      providerName: 'Stripe',
      providerPaymentId: getPaymentIntentId(dispute),
      amountCents: dispute.amount,
      reason: dispute.reason,
      respondBy: dueBy
        ? toDateString(new Date(dueBy * 1000).toISOString())
        : undefined,
    });
  },

  async handlePayPalRefund({ id, links }: PayPalRefundResource): Promise<void> {
    const captureUrl = links.find(({ rel }) => rel === 'up')?.href;
    const payment = await findPayment(captureUrl?.split('/').at(-1));
    await refundService.recordPayPalRefund(id, payment);
  },

  async handlePayPalDispute({
    dispute_id: id,
    reason,
    disputed_transactions: [transaction],
    dispute_amount: amount,
    seller_response_due_date: dueDate,
  }: PayPalDisputeResource): Promise<void> {
    await reportDispute({
      id,
      providerName: 'PayPal',
      providerPaymentId: transaction?.seller_transaction_id,
      amountCents: amount && toCents(amount.value),
      reason,
      respondBy: dueDate && toDateString(dueDate),
    });
  },

  async handlePayPalCaptureCompleted({
    id: captureId,
    supplementary_data: relatedData,
  }: PayPalCaptureResource): Promise<void> {
    const paypalOrderId = relatedData?.related_ids?.order_id;
    const paypalOrder = paypalOrderId
      ? await paypal.getOrder(paypalOrderId)
      : undefined;
    const orderId = paypalOrder?.orderId;
    const capture = paypalOrder?.capture;

    if (!capture || !orderId) {
      reportError(
        `PayPal capture ${captureId} does not belong to an order; manual review required.`,
      );
      return;
    }

    await confirmPayPalCapture({ paypalOrder, capture, orderId });
  },
};

const getCardPayment = async (
  paymentIntentId: string,
  { id: requesterId, role }: PaymentRequester,
): Promise<CardPayment> => {
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  const isPaymentOwner = paymentIntent.metadata?.userId === requesterId;
  if (!hasPermission(role, { payment: ['manage-all'] }) && !isPaymentOwner)
    throw new PaymentAccessDeniedError();

  const { success, data: metadata } = paymentIntentMetadataSchema.safeParse(
    paymentIntent.metadata,
  );
  if (!success) throw new PaymentOrderNotFoundError();

  return { paymentIntent, metadata };
};

const toPaymentDetails = (
  { id: paymentIntentId, status }: Stripe.PaymentIntent,
  order: OrderWithItemsAndProducts,
): PaymentDetails => ({
  paymentIntentId,
  status,
  receipt: getOrderReceipt(order),
});

const toCardPayment = (
  { id, amount_received: amountCents }: Stripe.PaymentIntent,
  orderId: string,
): PaymentInsert => ({
  orderId,
  provider: 'STRIPE',
  providerPaymentId: id,
  amountCents,
});

const capturePayPalPayment = async (
  paypalOrderId: string,
  orderId: string,
): Promise<PayPalOrder> => {
  try {
    const capturedOrder = await paypal.captureOrder(
      paypalOrderId,
      `paypal-capture-${orderId}`,
    );
    return capturedOrder;
  } catch (error) {
    if (error instanceof PayPalApiError && error.isDecline)
      throw new PayPalPaymentDeclinedError();
    throw error;
  }
};

const toPayPalPayment = (
  { id, amountCents }: PayPalCapture,
  orderId: string,
): PaymentInsert => ({
  orderId,
  provider: 'PAYPAL',
  providerPaymentId: id,
  amountCents,
});

const isExactPayPalAmount = (
  { currency, amountCents }: PayPalOrder,
  { totalCents }: OrderWithItemsAndProducts,
): boolean => currency === PAYPAL_CURRENCY && amountCents === totalCents;

const reportAmountMismatch = (
  { id, status }: PayPalOrder,
  orderId: string,
): void => {
  reportError(
    `PayPal order ${id} (${status}) does not match the total of order ${orderId}; manual review required.`,
  );
};

const getPaymentIntentId = ({
  payment_intent: paymentIntent,
}: Pick<Stripe.Refund, 'payment_intent'>): string | undefined =>
  typeof paymentIntent === 'string' ? paymentIntent : paymentIntent?.id;

const findPayment = async (
  providerPaymentId: string | undefined,
): Promise<Payment | undefined> => {
  if (!providerPaymentId) return undefined;

  const payment =
    await paymentRepository.findByProviderPaymentId(providerPaymentId);
  return payment;
};

const toDateString = (timestamp: string): string => timestamp.slice(0, 10);

const reportDispute = async ({
  id,
  providerName,
  providerPaymentId,
  amountCents,
  reason,
  respondBy,
}: PaymentDispute): Promise<void> => {
  const payment = await findPayment(providerPaymentId);
  const details = [
    `${providerName} dispute ${id}`,
    payment
      ? `order ${payment.orderId}`
      : `payment ${providerPaymentId ?? 'unknown'}, which is not linked to an order`,
    amountCents === undefined ? undefined : formatMoney(amountCents, 'en'),
    reason && `reason ${reason}`,
  ].filter(Boolean);
  const deadline = respondBy ? ` before ${respondBy}` : '';

  reportError(
    `${details.join(', ')}. Answer it in the ${providerName} dashboard${deadline}.`,
  );
};

const confirmPayment = async (
  payment: PaymentInsert,
): Promise<OrderWithItemsAndProducts> => {
  await orderService.getById(payment.orderId);
  const newPayment = await paymentRepository.create(payment);
  const paidOrder = await orderService.confirmOnlinePayment(payment.orderId);
  if (newPayment && paidOrder.status === 'CANCELLED')
    reportError(
      `${payment.provider} payment ${payment.providerPaymentId} arrived for the cancelled order ${paidOrder.id}. Refund it in the dashboard of the provider.`,
    );
  return paidOrder;
};

const confirmCardPayment = async (
  paymentIntent: Stripe.PaymentIntent,
  orderId: string,
): Promise<OrderWithItemsAndProducts> => {
  const { totalCents } = await orderService.getById(orderId);
  const { id, amount_received: amountCents, currency } = paymentIntent;
  if (currency !== CARD_PAYMENT_CURRENCY || amountCents !== totalCents) {
    reportError(
      `Card payment ${id} does not match the total of order ${orderId}; manual review required.`,
    );
    throw new PaymentAmountMismatchError();
  }

  const paidOrder = await confirmPayment(toCardPayment(paymentIntent, orderId));
  return paidOrder;
};

const confirmPayPalCapture = async ({
  paypalOrder,
  capture,
  orderId,
}: PayPalCaptureConfirmation): Promise<void> => {
  try {
    const order = await orderService.getById(orderId);
    if (!isExactPayPalAmount(paypalOrder, order)) {
      reportAmountMismatch(paypalOrder, orderId);
      return;
    }

    const paidOrder = await confirmPayment(toPayPalPayment(capture, orderId));
    await paymentService.sendPayPalConfirmationEmail(
      paidOrder,
      paypalOrder,
      await userService.getLocale(paidOrder.userId),
    );
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      reportError(
        `PayPal payment succeeded for missing order ${orderId} (capture ${capture.id}); manual review required.`,
      );
      return;
    }
    if (error instanceof InsufficientStockError) {
      reportError(
        `Insufficient stock for paid PayPal capture on order ${orderId}; Manual refund review required.`,
      );
      return;
    }
    throw error;
  }
};

const applyPayment = async (orderId: string): Promise<OrderOutcome> => {
  try {
    const { status } = await orderService.confirmOnlinePayment(orderId);
    return status === 'PAID' ? 'recovered' : 'unchanged';
  } catch (error) {
    if (!(error instanceof InsufficientStockError)) throw error;
    reportError(
      `Insufficient stock for paid order ${orderId}; manual refund review required.`,
    );
    return 'unchanged';
  }
};

const cancelUnpaidOrder = async (orderId: string): Promise<OrderOutcome> => {
  const isCancelled = await orderService.cancelAbandoned(orderId);
  return isCancelled ? 'cancelled' : 'unchanged';
};

const checkRecovery = async (
  orderId: string,
  paymentId: string,
): Promise<OrderOutcome> => {
  const { status } = await orderService.getById(orderId);
  if (status !== 'PAID') return 'unchanged';

  reportError(
    `Payment ${paymentId} of order ${orderId} was confirmed by the daily check, because its notice never arrived. Check the webhook of the provider.`,
  );
  return 'recovered';
};

const settleCardOrder = async ({
  id: orderId,
  createdAt,
}: AbandonedOrder): Promise<OrderOutcome> => {
  const orderSeconds = Math.floor(createdAt.getTime() / 1000);
  const nearbyPaymentIntents = stripe.paymentIntents.list({
    created: {
      gte: orderSeconds - PAYMENT_INTENT_SEARCH_SECONDS,
      lte: orderSeconds + PAYMENT_INTENT_SEARCH_SECONDS,
    },
    expand: ['data.latest_charge'],
    limit: 100,
  });

  for await (const paymentIntent of nearbyPaymentIntents) {
    const { id, status, metadata, latest_charge: charge } = paymentIntent;
    if (metadata.orderId !== orderId) continue;
    if (status === 'succeeded') {
      if (charge && typeof charge !== 'string' && charge.amount_refunded > 0) {
        reportReturnedPayment(id, orderId);
        return 'unchanged';
      }
      await paymentService.handlePaymentIntentSucceeded(paymentIntent);
      return checkRecovery(orderId, id);
    }
    if (status === 'processing') return 'unchanged';
    if (status !== 'canceled')
      await stripe.paymentIntents.cancel(id, {
        cancellation_reason: 'abandoned',
      });
  }
  return cancelUnpaidOrder(orderId);
};

const settlePayPalOrder = async ({
  id: orderId,
  paypalOrderId,
}: AbandonedOrder): Promise<OrderOutcome> => {
  const paypalOrder = paypalOrderId && (await findPayPalOrder(paypalOrderId));
  const capture = paypalOrder ? paypalOrder.capture : undefined;
  if (!paypalOrder || !capture || capture.isDeclined)
    return cancelUnpaidOrder(orderId);

  if (capture.status === 'PENDING') return 'unchanged';
  if (capture.status !== 'COMPLETED') {
    reportReturnedPayment(capture.id, orderId);
    return 'unchanged';
  }
  await confirmPayPalCapture({ paypalOrder, capture, orderId });
  return checkRecovery(orderId, capture.id);
};

/** PayPal forgets the orders that nobody approved, so a missing one was not paid. */
const findPayPalOrder = async (
  paypalOrderId: string,
): Promise<PayPalOrder | undefined> => {
  try {
    const paypalOrder = await paypal.getOrder(paypalOrderId);
    return paypalOrder;
  } catch (error) {
    if (error instanceof PayPalApiError && error.isNotFound) return undefined;
    throw error;
  }
};

const reportReturnedPayment = (paymentId: string, orderId: string): void => {
  reportError(
    `Payment ${paymentId} was given back but its order ${orderId} is still pending; manual review required.`,
  );
};

const getEmailRecipient = (
  {
    customerName,
    customerEmail,
    shippingAddress,
    shippingCity,
    shippingState,
    shippingZipCode,
  }: OrderWithItemsAndProducts,
  paymentRecipient: OrderEmailRecipient,
): OrderEmailRecipient => {
  if (!customerEmail) return paymentRecipient;

  return {
    customerName: customerName ?? undefined,
    customerEmail,
    shippingAddress:
      shippingAddress && shippingCity && shippingState && shippingZipCode
        ? toShippingAddress({
            shippingAddress,
            shippingCity,
            shippingState,
            shippingZipCode,
          })
        : undefined,
  };
};

const buildPayerShippingAddress = (
  payerInfo: PayPalOrder,
): ShippingAddress | undefined => {
  const payerAddress = payerInfo.payerAddress;
  if (!payerAddress) return undefined;

  return {
    address: payerAddress.address,
    city: payerAddress.city,
    state: payerAddress.state,
    zipCode: payerAddress.zipCode,
  };
};
