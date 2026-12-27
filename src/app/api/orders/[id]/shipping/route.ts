import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { CheckoutTotalChangedError } from '@/features/checkout/errors';
import {
  OrderAlreadyProcessedError,
  OrderCancelledError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import { checkoutSchema } from '@/features/orders/validators';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  TaxAddressNotFoundError,
  TaxCalculationFailedError,
} from '@/features/taxes/errors';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Update the delivery details of an order
 * @description Replace the delivery details of the customer's own card order while its payment is pending
 * @pathParams id
 * @body Checkout
 * @response 204
 * @responseDescription Delivery details updated
 * @openapi
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<'/api/orders/[id]/shipping'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = checkoutSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await orderService.updateCardDelivery(id, session.user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof TooManyRequestsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 429 },
      );
    }
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof OrderAlreadyProcessedError ||
      error instanceof OrderCancelledError ||
      error instanceof CheckoutTotalChangedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    if (error instanceof TaxAddressNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 400 },
      );
    }
    if (error instanceof TaxCalculationFailedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 502 },
      );
    }
    reportError('Error updating delivery details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update delivery details' },
      { status: 500 },
    );
  }
}
