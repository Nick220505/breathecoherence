import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from '@/features/returns/errors';
import { returnService } from '@/features/returns/service';
import type { OrderReturnRequest } from '@/features/returns/types';
import { createReturnRequestSchema } from '@/features/returns/validators';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Request an order return or exchange
 * @description Request the return or the exchange of some units of an owned paid or shipped order
 * @pathParams id
 * @body CreateReturnRequest
 * @response 201:OrderReturnRequest
 * @openapi
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<'/api/orders/[id]/return-requests'>,
) {
  try {
    const user = await requireUser();

    const { id: orderId } = await params;
    const data = await readBody(request, createReturnRequestSchema);

    const returnRequest = await returnService.create({
      ...data,
      orderId,
      requesterId: user.id,
    });

    return NextResponse.json<OrderReturnRequest>(returnRequest, {
      status: 201,
    });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating return request:',
      message: 'Failed to create return request',
      statuses: {
        404: [OrderNotFoundError],
        409: [
          ReturnRequestNotAllowedError,
          ReturnRequestAlreadyExistsError,
          ReturnQuantityExceededError,
        ],
      },
    });
  }
}
