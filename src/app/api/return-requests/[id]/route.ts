import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import {
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { ResolvedReturnRequest } from '@/features/orders/types';
import { decideReturnRequestSchema } from '@/features/orders/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Resolve a return or exchange request
 * @description Approve or reject a request (admin or employee only). An approved return puts the requested units back in stock and refunds them, an approved exchange does neither.
 * @pathParams id
 * @body DecideReturnRequest
 * @response ResolvedReturnRequest
 * @openapi
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<'/api/return-requests/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { returnRequest: ['review'] })) {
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

    return NextResponse.json<ResolvedReturnRequest>(returnRequest);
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
    reportError('Error resolving return request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to resolve return request' },
      { status: 500 },
    );
  }
}
