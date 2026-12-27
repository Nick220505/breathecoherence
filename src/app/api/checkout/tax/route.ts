import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { checkoutService } from '@/features/checkout/service';
import type { TaxQuote } from '@/features/checkout/types';
import { taxQuoteRequestSchema } from '@/features/orders/validators';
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
import type { ErrorResponse } from '@/lib/types';

/**
 * Calculate the sales tax of a delivery
 * @description Calculate the sales tax of the cart for a delivery address before the order is created. The calculations of a customer are limited.
 * @body TaxQuoteRequest
 * @response TaxQuote
 * @responseDescription Sales tax of the order in cents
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
    const { success, data, error } = taxQuoteRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const taxQuote = await checkoutService.getTaxQuote(session.user.id, data);

    return NextResponse.json<TaxQuote>(taxQuote);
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
    if (
      error instanceof ProductBaseRequiredError ||
      error instanceof TaxAddressNotFoundError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 400 },
      );
    }
    if (error instanceof InsufficientStockError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    if (error instanceof TaxCalculationFailedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 502 },
      );
    }
    reportError('Error calculating the sales tax:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to calculate the sales tax' },
      { status: 500 },
    );
  }
}
