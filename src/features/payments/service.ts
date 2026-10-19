import 'server-only';

import type Stripe from 'stripe';

import type { CheckoutConfirmation } from '@/features/checkout/types';
import {
  OrderEmailSendFailedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type {
  OrderWithItemsAndProducts,
  ShippingAddress,
} from '@/features/orders/types';
import { InsufficientStockError } from '@/features/products/errors';
import { fromCents } from '@/lib/money';
import { paypal } from '@/lib/paypal';
import type { PayPalOrder } from '@/lib/paypal/types';
import { stripe } from '@/lib/stripe';

import {
  InvalidWebhookSignatureError,
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
  PayPalCaptureFailedError,
  StripeWebhookSecretMissingError,
} from './errors';
import type { PaymentDetails, PaymentRequester } from './types';
import { paymentIntentMetadataSchema } from './validators';

export const paymentService = {
  async getPaymentDetails(
    paymentIntentId: string,
    { id: requesterId, role }: PaymentRequester,
  ): Promise<PaymentDetails> {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    const isPaymentOwner = paymentIntent.metadata?.userId === requesterId;
    if (role !== 'ADMIN' && !isPaymentOwner)
      throw new PaymentAccessDeniedError();

    const orderId = paymentIntent.metadata?.orderId;
    if (!orderId) throw new PaymentOrderNotFoundError();

    if (paymentIntent.status === 'succeeded') {
      await orderService.processPayment(orderId);
    }

    const paymentDetails: PaymentDetails = {
      paymentIntentId,
      orderId,
      status: paymentIntent.status,
      amountCents: paymentIntent.amount,
    };
    return paymentDetails;
  },

  async capturePayPalOrder(
    paypalOrderId: string,
    { id: requesterId, role }: PaymentRequester,
  ): Promise<CheckoutConfirmation> {
    const paypalOrder = await paypal.getOrder(paypalOrderId);
    if (!paypalOrder.customId) throw new PaymentOrderNotFoundError();

    const order = await orderService.getById(paypalOrder.customId);
    if (role !== 'ADMIN' && order.userId !== requesterId)
      throw new PaymentAccessDeniedError();

    let wasCaptured = false;
    if (paypalOrder.status !== 'COMPLETED') {
      if (paypalOrder.status !== 'APPROVED')
        throw new PayPalCaptureFailedError();

      const capturedOrder = await paypal.captureOrder(
        paypalOrderId,
        `paypal-capture-${order.id}`,
      );
      if (capturedOrder.status !== 'COMPLETED')
        throw new PayPalCaptureFailedError();
      wasCaptured = true;
    }

    try {
      const paidOrder = await orderService.processPayment(order.id);

      if (wasCaptured) {
        await this.sendPayPalConfirmationEmail(
          order.id,
          paidOrder,
          paypalOrder,
        );
      }

      const confirmation: CheckoutConfirmation = {
        orderId: paidOrder.id,
        status: paidOrder.status,
        amountCents: paidOrder.totalCents,
      };
      return confirmation;
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        console.error(
          `Insufficient stock for paid PayPal capture on order ${order.id}; order left PENDING. Manual refund review required.`,
        );
      }
      throw error;
    }
  },

  async sendPayPalConfirmationEmail(
    orderId: string,
    order: OrderWithItemsAndProducts,
    payerInfo: PayPalOrder,
  ): Promise<void> {
    if (!payerInfo.payerEmail) {
      console.error(
        `No payer information available for PayPal order ${payerInfo.id}; confirmation email for order ${orderId} was skipped. Manual review required.`,
      );
      return;
    }

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId,
        customerName: payerInfo.payerName ?? 'Valued Customer',
        customerEmail: payerInfo.payerEmail,
        items: order.items.map((item) => ({
          name: item.productName,
          priceCents: item.priceCents,
          quantity: item.quantity,
        })),
        totalCents: order.totalCents,
        shippingAddress: buildPayerShippingAddress(payerInfo),
      });
    } catch (error) {
      if (!(error instanceof OrderEmailSendFailedError)) throw error;
      console.error('PayPal order confirmation email failed:', error);
    }
  },

  async processWebhook(payload: string, signature: string): Promise<void> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) throw new StripeWebhookSecretMissingError();

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      throw new InvalidWebhookSignatureError();
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentIntentSucceeded(event.data.object);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentIntentFailed(event.data.object);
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
      console.error('Invalid metadata on payment intent', paymentIntent.id);
      return;
    }

    try {
      await orderService.processPayment(metadata.orderId);

      const order = await orderService.getById(metadata.orderId);

      const { customerAddress, customerCity, customerState, customerZipCode } =
        metadata;

      const shippingAddress: ShippingAddress | undefined =
        customerAddress && customerCity && customerState && customerZipCode
          ? {
              address: customerAddress,
              city: customerCity,
              state: customerState,
              zipCode: customerZipCode,
            }
          : undefined;

      if (metadata.customerEmail) {
        await orderService.sendOrderConfirmationEmail({
          orderId: metadata.orderId,
          customerName: metadata.customerName || 'Valued Customer',
          customerEmail: metadata.customerEmail,
          items: order.items.map((item) => ({
            name: item.productName,
            priceCents: item.priceCents,
            quantity: item.quantity,
          })),
          totalCents: order.totalCents,
          shippingAddress,
        });
      }
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        console.error(
          `Stripe payment succeeded for missing order ${metadata.orderId} (payment intent ${paymentIntent.id}); manual review required.`,
        );
        return;
      }
      if (error instanceof InsufficientStockError) {
        console.error(
          `Insufficient stock for paid order ${metadata.orderId}; order left PENDING and no confirmation email sent. Manual refund review required.`,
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
      console.error('Invalid metadata on payment intent', paymentIntent.id);
    }
  },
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
