import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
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
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const data = await readBody(request, taxQuoteRequestSchema);

    const taxQuote = await checkoutService.getTaxQuote(user.id, data);

    return NextResponse.json<TaxQuote>(taxQuote);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error calculating the sales tax:',
      message: 'Failed to calculate the sales tax',
      statuses: {
        400: [ProductBaseRequiredError, TaxAddressNotFoundError],
        404: [ProductNotFoundError],
        409: [InsufficientStockError],
        429: [TooManyRequestsError],
        502: [TaxCalculationFailedError],
      },
    });
  }
}
