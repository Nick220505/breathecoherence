import { NextRequest, NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { PaymentDetails } from '@/features/payments/types';
import { InsufficientStockError } from '@/features/products/errors';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get payment details
 * @description Retrieve payment intent details and associated order information
 * @pathParams id
 * @response PaymentDetails
 * @responseDescription Payment intent details with order reference
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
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
    const paymentDetails = await paymentService.getPaymentDetails(
      id,
      session.user,
    );

    return NextResponse.json<PaymentDetails>(paymentDetails);
  } catch (error) {
    if (error instanceof PaymentAccessDeniedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 403 },
      );
    }
    if (
      error instanceof PaymentOrderNotFoundError ||
      error instanceof OrderNotFoundError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof InsufficientStockError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error fetching payment details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error fetching payment details' },
      { status: 500 },
    );
  }
}
