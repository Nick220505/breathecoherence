import { NextRequest, NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { PaymentDetails } from '@/features/payments/types';
import { InsufficientStockError } from '@/features/products/errors';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Confirm a card payment
 * @description Ask Stripe for the state of the customer's own payment and, when it succeeded, mark its order as paid and send the confirmation email. The webhook does the same, so calling it again changes nothing.
 * @pathParams id
 * @response PaymentDetails
 * @responseDescription Payment intent details with the updated order
 * @openapi
 */
export async function POST(
  _request: NextRequest,
  { params }: RouteContext<'/api/payments/[id]/confirm'>,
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
    const paymentDetails = await paymentService.confirmCardPayment(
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
    if (
      error instanceof InsufficientStockError ||
      error instanceof PaymentAmountMismatchError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error confirming card payment:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error confirming card payment' },
      { status: 500 },
    );
  }
}
