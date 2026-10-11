import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  DEFAULT_PAYMENT_CURRENCY,
  PAYMENT_METHOD_TYPES,
} from '@/features/orders/constants';
import {
  calculateCheckoutTotals,
  paymentIntentRequestSchema,
} from '@/features/orders/validators';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import {
  InsufficientStockError,
  ProductNotFoundError,
} from '@/features/products/errors';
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
export async function POST(req: NextRequest) {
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

    const { shippingDetails } = data;
    const validatedItems = await productService.validateCartItems(data.items);
    const subtotal = validatedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const { total } = calculateCheckoutTotals(subtotal);

    const order = await orderService.createOrder(
      session.user.id,
      total,
      validatedItems.map((item) => ({
        productId: item.productId,
        productName: item.name,
        productDescription: item.description,
        productImageBase64: item.imageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        quantity: item.quantity,
        price: item.price,
      })),
    );

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100),
      currency: DEFAULT_PAYMENT_CURRENCY,
      payment_method_types: [...PAYMENT_METHOD_TYPES],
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
    if (error instanceof InsufficientStockError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 409 },
      );
    }
    console.error('Error creating payment intent:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error creating payment intent' },
      { status: 500 },
    );
  }
}
