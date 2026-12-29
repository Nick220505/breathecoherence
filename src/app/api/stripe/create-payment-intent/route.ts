import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { BotDetectedError } from '@/features/bot-check/errors';
import { PaymentIntentCreationFailedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import type { PaymentIntentResponse } from '@/features/checkout/types';
import { CheckoutTotalChangedError } from '@/features/orders/errors';
import { checkoutRequestSchema } from '@/features/orders/validators';
import {
  InsufficientStockError,
  ProductBaseRequiredError,
  ProductNotFoundError,
} from '@/features/products/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  TaxAddressNotFoundError,
  TaxCalculationFailedError,
} from '@/features/taxes/errors';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Create payment intent
 * @description Create a pending order and a Stripe payment intent for checkout. Accepts an optional `locale` query parameter (`en` or `es`) for the confirmation email.
 * @body CheckoutRequest
 * @response PaymentIntentResponse
 * @responseDescription Payment intent client secret and pending order id
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { success, data, error } = checkoutRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const paymentIntent = await checkoutService.createCardPayment(
      session.user.id,
      data,
      getRequestLocale(request),
    );

    return NextResponse.json<PaymentIntentResponse>(paymentIntent);
  } catch (error) {
    if (error instanceof BotDetectedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 403 },
      );
    }
    if (error instanceof TooManyRequestsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 429 },
      );
    }
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof ProductBaseRequiredError ||
      error instanceof TaxAddressNotFoundError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 400 },
      );
    }
    if (
      error instanceof InsufficientStockError ||
      error instanceof CheckoutTotalChangedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    if (
      error instanceof TaxCalculationFailedError ||
      error instanceof PaymentIntentCreationFailedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 502 },
      );
    }
    reportError('Error creating payment intent:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error creating payment intent' },
      { status: 500 },
    );
  }
}
