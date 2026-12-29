import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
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
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const data = await readBody(request, checkoutRequestSchema);

    const paymentIntent = await checkoutService.createCardPayment(
      user.id,
      data,
      getRequestLocale(request),
    );

    return NextResponse.json<PaymentIntentResponse>(paymentIntent);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating payment intent:',
      message: 'Error creating payment intent',
      statuses: {
        400: [ProductBaseRequiredError, TaxAddressNotFoundError],
        403: [BotDetectedError],
        404: [ProductNotFoundError],
        409: [InsufficientStockError, CheckoutTotalChangedError],
        429: [TooManyRequestsError],
        502: [TaxCalculationFailedError, PaymentIntentCreationFailedError],
      },
    });
  }
}
