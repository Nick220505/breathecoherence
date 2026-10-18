import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotFoundError,
} from '@/features/orders/errors';
import type { ReturnRequest } from '@/features/orders/schema';
import { orderService } from '@/features/orders/service';
import { decideReturnRequestSchema } from '@/features/orders/validators';
import type { ErrorResponse } from '@/lib/types';

/**
 * Resolve a return request
 * @description Approve or reject a return request (admin or employee only)
 * @pathParams id
 * @body DecideReturnRequest
 * @response ReturnRequest
 * @openapi
 */
export async function PATCH(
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

    if (session.user.role !== 'ADMIN' && session.user.role !== 'EMPLOYEE') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = decideReturnRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const returnRequest = await orderService.resolveReturnRequest(
      id,
      session.user.id,
      data,
    );

    return NextResponse.json<ReturnRequest>(returnRequest);
  } catch (error) {
    if (
      error instanceof ReturnRequestNotFoundError ||
      error instanceof ReturnRequestAlreadyResolvedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: error instanceof ReturnRequestNotFoundError ? 404 : 409 },
      );
    }
    console.error('Error resolving return request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to resolve return request' },
      { status: 500 },
    );
  }
}
