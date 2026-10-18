import 'server-only';

import { OrderEmailSendFailedError } from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type {
  PaymentIntentRequest,
  PhysicalOrderRequest,
} from '@/features/orders/validators';
import { productService } from '@/features/products/service';
import type { CartItemInput } from '@/features/products/types';
import { toCents } from '@/lib/money';
import { paypal } from '@/lib/paypal';
import { PayPalApiError } from '@/lib/paypal/errors';
import { stripe } from '@/lib/stripe';

import {
  PaymentIntentCreationFailedError,
  PayPalPaymentCreationFailedError,
} from './errors';
import { calculateCheckoutTotals } from './pricing';
import type {
  CheckoutConfirmation,
  PayPalOrderResponse,
  PaymentIntentResponse,
  PendingCheckoutOrder,
} from './types';

export const checkoutService = {
  async createPendingOrder(
    userId: string,
    items: CartItemInput[],
  ): Promise<PendingCheckoutOrder> {
    const validatedItems = await productService.validateCartItems(items);
    const subtotal = validatedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const { total } = calculateCheckoutTotals(subtotal);

    const order = await orderService.create({
      userId,
      total,
      items: validatedItems.map((item) => ({
        productId: item.productId,
        productName: item.name,
        productDescription: item.description,
        productImageBase64: item.imageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        quantity: item.quantity,
        price: item.price,
      })),
    });

    return { order, validatedItems, total };
  },

  async createPhysicalOrder(
    userId: string,
    { items, shippingDetails }: PhysicalOrderRequest,
  ): Promise<CheckoutConfirmation> {
    const { order, validatedItems, total } = await this.createPendingOrder(
      userId,
      items,
    );

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId: order.id,
        customerName: shippingDetails.name,
        customerEmail: shippingDetails.email,
        items: validatedItems.map((item) => ({
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
        total,
        shippingAddress: {
          address: shippingDetails.address,
          city: shippingDetails.city,
          state: shippingDetails.state,
          zipCode: shippingDetails.postalCode,
        },
      });
    } catch (error) {
      if (!(error instanceof OrderEmailSendFailedError)) throw error;
      console.error('Physical payment order email failed:', error);
    }

    const confirmation: CheckoutConfirmation = {
      orderId: order.id,
      status: order.status,
      amount: total,
    };
    return confirmation;
  },

  async createCardPayment(
    userId: string,
    { items, shippingDetails }: PaymentIntentRequest,
  ): Promise<PaymentIntentResponse> {
    const { order, total } = await this.createPendingOrder(userId, items);

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: toCents(total),
        currency: 'usd',
        metadata: {
          orderId: order.id,
          userId,
          customerEmail: shippingDetails.email,
          customerName: shippingDetails.name,
          customerAddress: shippingDetails.address,
          customerCity: shippingDetails.city,
          customerState: shippingDetails.state,
          customerZipCode: shippingDetails.zipCode,
        },
      },
      { idempotencyKey: `checkout-card-${order.id}` },
    );

    if (!paymentIntent.client_secret)
      throw new PaymentIntentCreationFailedError();

    const paymentIntentResponse: PaymentIntentResponse = {
      clientSecret: paymentIntent.client_secret,
    };
    return paymentIntentResponse;
  },

  async createPayPalPayment(
    userId: string,
    { items, shippingDetails }: PaymentIntentRequest,
  ): Promise<PayPalOrderResponse> {
    const { order, total } = await this.createPendingOrder(userId, items);

    try {
      const paypalOrderId = await paypal.createOrder({
        amount: total,
        orderId: order.id,
        customerEmail: shippingDetails.email,
        customerName: shippingDetails.name,
        customerAddress: shippingDetails.address,
        customerCity: shippingDetails.city,
        customerState: shippingDetails.state,
        customerZipCode: shippingDetails.zipCode,
      });

      const payPalOrderResponse: PayPalOrderResponse = { paypalOrderId };
      return payPalOrderResponse;
    } catch (error) {
      if (!(error instanceof PayPalApiError)) throw error;
      console.error('PayPal order creation failed:', error);
      throw new PayPalPaymentCreationFailedError();
    }
  },
};
