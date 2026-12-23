import 'server-only';

import type { Locale } from 'next-intl';

import { OrderEmailSendFailedError } from '@/features/orders/errors';
import {
  toDeliveryDetails,
  toShippingAddress,
} from '@/features/orders/mappers';
import { orderService } from '@/features/orders/service';
import type {
  PaymentIntentRequest,
  PhysicalOrderRequest,
} from '@/features/orders/validators';
import { productService } from '@/features/products/service';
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
  CheckoutOrder,
  CheckoutOrderInput,
  PayPalOrderResponse,
  PaymentIntentResponse,
} from './types';

export const checkoutService = {
  async createOrder({
    items,
    ...orderDetails
  }: CheckoutOrderInput): Promise<CheckoutOrder> {
    const validatedItems = await productService.validateCartItems(items);
    const subtotalCents = validatedItems.reduce(
      (sum, item) => sum + item.priceCents * item.quantity,
      0,
    );
    const { totalCents } = calculateCheckoutTotals(subtotalCents);

    const order = await orderService.create({
      ...orderDetails,
      totalCents,
      items: validatedItems.map((item) => ({
        productId: item.productId,
        productName: item.name,
        productDescription: item.description,
        productImageBase64: item.imageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        quantity: item.quantity,
        priceCents: item.priceCents,
      })),
    });

    return { order, validatedItems, totalCents };
  },

  async createPhysicalOrder(
    userId: string,
    { items, shippingDetails }: PhysicalOrderRequest,
    locale: Locale,
  ): Promise<CheckoutConfirmation> {
    const deliveryDetails = toDeliveryDetails(shippingDetails);
    const { order, validatedItems, totalCents } = await this.createOrder({
      userId,
      items,
      paymentMethod: 'PHYSICAL',
      ...deliveryDetails,
    });

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId: order.id,
        customerName: deliveryDetails.customerName,
        customerEmail: deliveryDetails.customerEmail,
        items: validatedItems.map((item) => ({
          name: item.name,
          priceCents: item.priceCents,
          quantity: item.quantity,
        })),
        totalCents,
        paymentMethod: 'PHYSICAL',
        shippingAddress: toShippingAddress(deliveryDetails),
        locale,
      });
    } catch (error) {
      if (!(error instanceof OrderEmailSendFailedError)) throw error;
      console.error('Physical payment order email failed:', error);
    }

    const confirmation: CheckoutConfirmation = {
      orderId: order.id,
      status: order.status,
      amountCents: totalCents,
    };
    return confirmation;
  },

  async createCardPayment(
    userId: string,
    { items, shippingDetails }: PaymentIntentRequest,
    locale: Locale,
  ): Promise<PaymentIntentResponse> {
    const { order, totalCents } = await this.createOrder({
      userId,
      items,
      paymentMethod: 'CARD',
      ...toDeliveryDetails({
        ...shippingDetails,
        postalCode: shippingDetails.zipCode,
      }),
    });

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: totalCents,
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
          locale,
        },
      },
      { idempotencyKey: `checkout-card-${order.id}` },
    );

    if (!paymentIntent.client_secret)
      throw new PaymentIntentCreationFailedError();

    const paymentIntentResponse: PaymentIntentResponse = {
      clientSecret: paymentIntent.client_secret,
      orderId: order.id,
    };
    return paymentIntentResponse;
  },

  async createPayPalPayment(
    userId: string,
    { items, shippingDetails }: PaymentIntentRequest,
  ): Promise<PayPalOrderResponse> {
    const { order, totalCents } = await this.createOrder({
      userId,
      items,
      paymentMethod: 'PAYPAL',
      ...toDeliveryDetails({
        ...shippingDetails,
        postalCode: shippingDetails.zipCode,
      }),
    });

    try {
      const paypalOrderId = await paypal.createOrder({
        amountCents: totalCents,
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
