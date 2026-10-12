import Stripe from 'stripe';

import { orderService } from '@/features/orders/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import { InsufficientStockError } from '@/features/products/errors';
import type { ShippingAddress } from '@/features/orders/types';

export async function handlePaymentIntentSucceeded(
  paymentIntent: Stripe.PaymentIntent,
) {
  try {
    const {
      orderId,
      customerEmail,
      customerName,
      customerAddress,
      customerCity,
      customerState,
      customerZipCode,
    } = paymentIntent.metadata || {};

    if (!orderId) {
      return false;
    }

    await orderService.processPayment(orderId);

    const order = await orderService.findUniqueWithItems(orderId);

    const orderItems = order.items.map((item) => ({
      name: item.productName,
      price: item.price,
      quantity: item.quantity,
    }));

    let shippingAddress: ShippingAddress | undefined;
    if (customerAddress && customerCity && customerState && customerZipCode) {
      shippingAddress = {
        address: customerAddress,
        city: customerCity,
        state: customerState,
        zipCode: customerZipCode,
      };
    }

    if (customerEmail) {
      await orderService.sendOrderConfirmationEmail({
        orderId,
        customerName: customerName || 'Valued Customer',
        customerEmail,
        items: orderItems,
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
        `Insufficient stock for paid order ${paymentIntent.metadata?.orderId}; order left PENDING and no confirmation email sent. Manual refund review required.`,
      );
      return false;
    }
    throw error;
  }
}

export async function handlePaymentIntentFailed(
  paymentIntent: Stripe.PaymentIntent,
) {
  const { orderId } = paymentIntent.metadata || {};

  if (!orderId) {
    console.error('No orderId found in payment intent metadata');
    return false;
  }

  await orderService.updateOrderStatus(orderId, 'PENDING');

  return true;
}
