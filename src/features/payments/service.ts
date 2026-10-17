import 'server-only';

import type Stripe from 'stripe';

import {
  InvalidOrderTransitionError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { ShippingAddress } from '@/features/orders/types';
import { InsufficientStockError } from '@/features/products/errors';
import { stripe } from '@/lib/stripe';

import {
  InvalidWebhookSignatureError,
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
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
      amount: paymentIntent.amount / 100,
    };
    return paymentDetails;
  },

  async processWebhook(payload: string, signature: string): Promise<void> {
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET!,
      );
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
  ): Promise<boolean> {
    const { success, data: metadata } = paymentIntentMetadataSchema.safeParse(
      paymentIntent.metadata,
    );

    if (!success) {
      console.error('Invalid metadata on payment intent', paymentIntent.id);
      return false;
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
            price: item.price,
            quantity: item.quantity,
          })),
          total: order.total,
          shippingAddress,
        });
      }

      return true;
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        console.error('Order not found:', error);
        return false;
      }
      if (error instanceof InsufficientStockError) {
        console.error(
          `Insufficient stock for paid order ${metadata.orderId}; order left PENDING and no confirmation email sent. Manual refund review required.`,
        );
        return false;
      }
      throw error;
    }
  },

  async handlePaymentIntentFailed(
    paymentIntent: Stripe.PaymentIntent,
  ): Promise<boolean> {
    const { success, data: metadata } = paymentIntentMetadataSchema.safeParse(
      paymentIntent.metadata,
    );

    if (!success) {
      console.error('Invalid metadata on payment intent', paymentIntent.id);
      return false;
    }

    try {
      await orderService.updateStatus(metadata.orderId, { status: 'PENDING' });
    } catch (error) {
      if (error instanceof InvalidOrderTransitionError) {
        console.error(
          `Ignored late payment failure for order ${metadata.orderId}: it already left the PENDING status`,
        );
        return false;
      }
      throw error;
    }

    return true;
  },
};
