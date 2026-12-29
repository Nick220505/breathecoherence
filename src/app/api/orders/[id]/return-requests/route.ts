import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from '@/features/returns/errors';
import { returnService } from '@/features/returns/service';
import type { OrderReturnRequest } from '@/features/returns/types';
import { createReturnRequestSchema } from '@/features/returns/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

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
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { id: orderId } = await params;
    const body = await request.json();
    const { success, data, error } = createReturnRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const returnRequest = await returnService.create({
      ...data,
      orderId,
      requesterId: session.user.id,
    });

    return NextResponse.json<OrderReturnRequest>(returnRequest, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof ReturnRequestNotAllowedError ||
      error instanceof ReturnRequestAlreadyExistsError ||
      error instanceof ReturnQuantityExceededError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error creating return request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create return request' },
      { status: 500 },
    );
  }
}
