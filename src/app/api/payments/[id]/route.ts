import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { PaymentDetails } from '@/features/payments/types';
import { toErrorResponse } from '@/lib/route-errors';

/**
 * Get payment details
 * @description Retrieve payment intent details and associated order information. It changes nothing.
 * @pathParams id
 * @response PaymentDetails
 * @responseDescription Payment intent details with order reference
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<'/api/payments/[id]'>,
) {
  try {
    const user = await requireUser();

    const { id } = await params;
    const paymentDetails = await paymentService.getPaymentDetails(id, user);

    return NextResponse.json<PaymentDetails>(paymentDetails);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching payment details:',
      message: 'Error fetching payment details',
      statuses: {
        403: [PaymentAccessDeniedError],
        404: [PaymentOrderNotFoundError, OrderNotFoundError],
      },
    });
  }
}
