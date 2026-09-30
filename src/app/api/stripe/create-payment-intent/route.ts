import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  calculateCheckoutTotals,
  paymentIntentRequestSchema,
} from '@/features/orders/validators';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { ProductNotFoundError } from '@/features/products/errors';
import type { ErrorResponse } from '@/lib/types';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

interface PaymentIntentResponse {
  clientSecret: string;
}

/**
 * Create payment intent
 * @description Create a Stripe payment intent for checkout
 * @body PaymentIntentRequest
 * @response PaymentIntentResponse
 * @responseDescription Payment intent client secret
 * @openapi
 */
export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { success, data, error } = paymentIntentRequestSchema.safeParse(
      await req.json(),
    );

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const { items, shippingDetails } = data;
    const subtotal = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const { total } = calculateCheckoutTotals(subtotal);

    for (const item of items) {
      const product = await productService.findByIdWithStock(item.id);

      if (product.stock < item.quantity) {
        return NextResponse.json<ErrorResponse>(
          {
            error: `Insufficient stock for ${item.name}. Available: ${product.stock}, Requested: ${item.quantity}`,
          },
          { status: 400 },
        );
      }
    }

    const order = await orderService.createOrder(
      session.user.id,
      total,
      items.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        price: item.price,
      })),
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100),
      currency: 'usd',
      payment_method_types: ['card'],
      metadata: {
        orderId: order.id,
        userId: session.user.id,
        customerEmail: shippingDetails.email,
        customerName: shippingDetails.name,
        customerAddress: shippingDetails.address,
        customerCity: shippingDetails.city,
        customerState: shippingDetails.state,
        customerZipCode: shippingDetails.zipCode,
      },
    });

    if (!paymentIntent.client_secret) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Failed to create payment intent' },
        { status: 500 },
      );
    }

    return NextResponse.json<PaymentIntentResponse>({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error creating payment intent:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error creating payment intent' },
      { status: 500 },
    );
  }
}
