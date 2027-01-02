import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { PaymentDetails } from '@/features/payments/types';
import { InsufficientStockError } from '@/features/products/errors';
import { toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const { id } = await params;
    const paymentDetails = await paymentService.confirmCardPayment(id, user);

    return NextResponse.json<PaymentDetails>(paymentDetails);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error confirming card payment:',
      message: 'Error confirming card payment',
      statuses: {
        403: [PaymentAccessDeniedError],
        404: [PaymentOrderNotFoundError, OrderNotFoundError],
        409: [InsufficientStockError, PaymentAmountMismatchError],
      },
    });
  }
}
