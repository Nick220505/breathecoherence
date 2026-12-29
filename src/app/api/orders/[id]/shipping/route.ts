import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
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
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const { id } = await params;
    const data = await readBody(request, checkoutSchema);

    await orderService.updateCardDelivery(id, user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating delivery details:',
      message: 'Failed to update delivery details',
      statuses: {
        400: [TaxAddressNotFoundError],
        404: [OrderNotFoundError],
        409: [
          OrderAlreadyProcessedError,
          OrderCancelledError,
          CheckoutTotalChangedError,
        ],
        429: [TooManyRequestsError],
        502: [TaxCalculationFailedError],
      },
    });
  }
}
