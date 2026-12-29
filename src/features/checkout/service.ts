import 'server-only';

import type { Locale } from 'next-intl';

import { botCheckService } from '@/features/bot-check/service';
import {
  CheckoutTotalChangedError,
  OrderEmailSendFailedError,
} from '@/features/orders/errors';
import {
  toDeliveryDetails,
  toShippingAddress,
} from '@/features/orders/mappers';
import type { Order } from '@/features/orders/schema';
import { orderService } from '@/features/orders/service';
import type {
  CheckoutRequest,
  TaxQuoteRequest,
} from '@/features/orders/validators';
import type { CheckoutConfirmation } from '@/features/payments/types';
import { productService } from '@/features/products/service';
import { requestLimitService } from '@/features/request-limits/service';
import { taxService } from '@/features/taxes/service';
import { reportError } from '@/lib/error-alerts';
import { calculateSubtotal, CARD_PAYMENT_CURRENCY } from '@/lib/money';
import { paypal } from '@/lib/paypal';
import { PayPalApiError } from '@/lib/paypal/errors';
import { stripe } from '@/lib/stripe';

import {
  PaymentIntentCreationFailedError,
  PayPalPaymentCreationFailedError,
} from './errors';
import type {
  CheckoutOrderInput,
  PayPalOrderResponse,
  PaymentIntentResponse,
  TaxQuote,
} from './types';

export const checkoutService = {
  async getTaxQuote(
    userId: string,
    {
      items,
      shippingAddress: { postalCode, ...shippingAddress },
    }: TaxQuoteRequest,
  ): Promise<TaxQuote> {
    await requestLimitService.enforce('tax-calculation', userId);

    const validatedItems = await productService.validateCartItems(items);
    const { stateTaxCents, countyTaxCents } = await taxService.calculate({
      items: validatedItems,
      isStorePickup: false,
      shippingAddress: { ...shippingAddress, zipCode: postalCode },
    });
    const taxQuote: TaxQuote = { taxCents: stateTaxCents + countyTaxCents };
    return taxQuote;
  },

  async createOrder({
    items,
    totalCents: expectedTotalCents,
    ...orderDetails
  }: CheckoutOrderInput): Promise<Order> {
    await requestLimitService.enforce('payment', orderDetails.userId);

    const validatedItems = await productService.validateCartItems(items);
    const { itemTaxCents, ...salesTax } = await taxService.calculate({
      items: validatedItems,
      isStorePickup: orderDetails.paymentMethod === 'PHYSICAL',
      shippingAddress: toShippingAddress(orderDetails),
    });
    const totalCents =
      calculateSubtotal(validatedItems) +
      salesTax.stateTaxCents +
      salesTax.countyTaxCents;
    if (totalCents !== expectedTotalCents)
      throw new CheckoutTotalChangedError();

    const order = await orderService.create({
      ...orderDetails,
      ...salesTax,
      totalCents,
      items: validatedItems.map((item, index) => ({
        productId: item.productId,
        productName: item.name,
        productDescription: item.description,
        productImageBase64: item.imageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        base: item.base,
        quantity: item.quantity,
        priceCents: item.priceCents,
        taxCents: itemTaxCents[index],
      })),
    });
    return order;
  },

  async createPhysicalOrder(
    userId: string,
    { items, totalCents, shippingDetails }: CheckoutRequest,
    locale: Locale,
  ): Promise<CheckoutConfirmation> {
    const deliveryDetails = toDeliveryDetails(shippingDetails);
    const order = await this.createOrder({
      userId,
      items,
      totalCents,
      paymentMethod: 'PHYSICAL',
      ...deliveryDetails,
    });

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId: order.id,
        customerName: deliveryDetails.customerName,
        customerEmail: deliveryDetails.customerEmail,
        shippingAddress: toShippingAddress(deliveryDetails),
        locale,
      });
    } catch (error) {
      if (!(error instanceof OrderEmailSendFailedError)) throw error;
      reportError('Physical payment order email failed:', error);
    }

    const confirmation: CheckoutConfirmation = {
      orderId: order.id,
      status: order.status,
      amountCents: order.totalCents,
    };
    return confirmation;
  },

  async createCardPayment(
    userId: string,
    { items, totalCents, shippingDetails }: CheckoutRequest,
    locale: Locale,
  ): Promise<PaymentIntentResponse> {
    await botCheckService.rejectBots();

    const order = await this.createOrder({
      userId,
      items,
      totalCents,
      paymentMethod: 'CARD',
      ...toDeliveryDetails(shippingDetails),
    });

    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount: order.totalCents,
        currency: CARD_PAYMENT_CURRENCY,
        metadata: {
          orderId: order.id,
          userId,
          customerEmail: shippingDetails.email,
          customerName: shippingDetails.name,
          customerAddress: shippingDetails.address,
          customerCity: shippingDetails.city,
          customerState: shippingDetails.state,
          customerZipCode: shippingDetails.postalCode,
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
    { items, totalCents, shippingDetails }: CheckoutRequest,
  ): Promise<PayPalOrderResponse> {
    await botCheckService.rejectBots();

    const order = await this.createOrder({
      userId,
      items,
      totalCents,
      paymentMethod: 'PAYPAL',
      ...toDeliveryDetails(shippingDetails),
    });

    const { items: orderItems } = await orderService.getById(order.id);
    const subtotalCents = calculateSubtotal(orderItems);

    try {
      const paypalOrderId = await paypal.createOrder({
        items: orderItems.map(({ productName, quantity, priceCents }) => ({
          name: productName,
          quantity,
          priceCents,
        })),
        subtotalCents,
        taxCents: order.totalCents - subtotalCents,
        amountCents: order.totalCents,
        orderId: order.id,
        customerEmail: shippingDetails.email,
        customerName: shippingDetails.name,
        customerAddress: shippingDetails.address,
        customerCity: shippingDetails.city,
        customerState: shippingDetails.state,
        customerZipCode: shippingDetails.postalCode,
      });
      await orderService.savePayPalOrderId(order.id, paypalOrderId);

      const payPalOrderResponse: PayPalOrderResponse = { paypalOrderId };
      return payPalOrderResponse;
    } catch (error) {
      if (!(error instanceof PayPalApiError)) throw error;
      reportError('PayPal order creation failed:', error);
      throw new PayPalPaymentCreationFailedError();
    }
  },
};
