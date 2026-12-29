import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import { BotDetectedError } from '@/features/bot-check/errors';
import { PayPalPaymentCreationFailedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import type { PayPalOrderResponse } from '@/features/checkout/types';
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
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Create PayPal order
 * @description Create a pending order and a PayPal order for checkout with server-side pricing
 * @body CheckoutRequest
 * @response PayPalOrderResponse
 * @responseDescription PayPal order id for the buttons
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();

    const data = await readBody(request, checkoutRequestSchema);

    const payPalOrder = await checkoutService.createPayPalPayment(
      user.id,
      data,
    );

    return NextResponse.json<PayPalOrderResponse>(payPalOrder);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating PayPal order:',
      message: 'Error creating PayPal order',
      statuses: {
        400: [ProductBaseRequiredError, TaxAddressNotFoundError],
        403: [BotDetectedError],
        404: [ProductNotFoundError],
        409: [InsufficientStockError, CheckoutTotalChangedError],
        429: [TooManyRequestsError],
        502: [TaxCalculationFailedError, PayPalPaymentCreationFailedError],
      },
    });
  }
}
