import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  OrderNotFoundError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestNotAllowedError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import { createReturnRequestSchema } from '@/features/orders/validators';
import type { ReturnRequest } from '@/features/orders/schema';
import type { ErrorResponse } from '@/lib/types';

/**
 * Request an order return
 * @description Create a return request for an owned paid or shipped order
 * @pathParams id
 * @body CreateReturnRequest
 * @response 201:ReturnRequest
 * @openapi
 */
export async function POST(
  request: NextRequest,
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

    const { id: orderId } = await params;
    const body = await request.json();
    const { success, data, error } = createReturnRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const returnRequest = await orderService.createReturnRequest({
      ...data,
      orderId,
      requesterId: session.user.id,
    });

    return NextResponse.json<ReturnRequest>(returnRequest, { status: 201 });
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof ReturnRequestNotAllowedError ||
      error instanceof ReturnRequestAlreadyExistsError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    console.error('Error creating return request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create return request' },
      { status: 500 },
    );
  }
}
