import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import { checkoutService } from '@/features/checkout/service';
import type { CheckoutConfirmation } from '@/features/checkout/types';
import {
  ReservationTooLargeError,
  TooManyReservationsError,
} from '@/features/orders/errors';
import { checkoutRequestSchema } from '@/features/orders/validators';
import {
  InsufficientStockError,
  ProductBaseRequiredError,
  ProductNotFoundError,
} from '@/features/products/errors';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Create an order for payment at a physical location
 * @description Create a pending order that reserves its items until the customer pays for them at a physical location. The open orders of a customer and the units of each order are limited. Accepts an optional `locale` query parameter (`en` or `es`) for the confirmation email.
 * @body CheckoutRequest
 * @response 201:CheckoutConfirmation
 * @responseDescription Pending order confirmation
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

    const confirmation = await checkoutService.createPhysicalOrder(
      session.user.id,
      data,
      getRequestLocale(request),
    );

    return NextResponse.json<CheckoutConfirmation>(confirmation, {
      status: 201,
    });
  } catch (error) {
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
    if (error instanceof ProductBaseRequiredError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 400 },
      );
    }
    if (
      error instanceof InsufficientStockError ||
      error instanceof CheckoutTotalChangedError ||
      error instanceof TooManyReservationsError ||
      error instanceof ReservationTooLargeError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error creating physical payment order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create order' },
      { status: 500 },
    );
  }
}
