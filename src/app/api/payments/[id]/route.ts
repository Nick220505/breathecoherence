import { NextResponse } from 'next/server';
import Stripe from 'stripe';

import { auth } from '@/auth';
import { orderService } from '@/features/orders/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import { InsufficientStockError } from '@/features/products/errors';
import type { ErrorResponse } from '@/lib/types';
import type { PaymentDetails } from '@/features/orders/types';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Get payment details
 * @description Retrieve payment intent details and associated order information
 * @pathParams id
 * @response PaymentDetails
 * @responseDescription Payment intent details with order reference
 * @openapi
 */
export async function GET(_request: Request, context: RouteParams) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { id } = await context.params;

    const paymentIntent = await stripe.paymentIntents.retrieve(id);

    const isPaymentOwner = paymentIntent.metadata?.userId === session.user.id;

    if (session.user.role !== 'ADMIN' && !isPaymentOwner) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Unauthorized to access this payment' },
        { status: 403 },
      );
    }

    const orderId = paymentIntent.metadata?.orderId;

    if (!orderId) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Order not found for this payment' },
        { status: 404 },
      );
    }

    if (paymentIntent.status === 'succeeded') {
      await orderService.processPayment(orderId);
    }

    return NextResponse.json<PaymentDetails>({
      paymentIntentId: id,
      orderId,
      status: paymentIntent.status,
      amount: paymentIntent.amount / 100,
    });
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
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
    console.error('Error fetching payment details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error fetching payment details' },
      { status: 500 },
    );
  }
}
