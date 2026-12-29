import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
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
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const data = await readBody(request, checkoutRequestSchema);

    const confirmation = await checkoutService.createPhysicalOrder(
      user.id,
      data,
      getRequestLocale(request),
    );

    return NextResponse.json<CheckoutConfirmation>(confirmation, {
      status: 201,
    });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating physical payment order:',
      message: 'Failed to create order',
      statuses: {
        400: [ProductBaseRequiredError],
        404: [ProductNotFoundError],
        409: [
          InsufficientStockError,
          CheckoutTotalChangedError,
          TooManyReservationsError,
          ReservationTooLargeError,
        ],
        429: [TooManyRequestsError],
      },
    });
  }
}
