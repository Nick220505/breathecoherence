import { NextRequest, NextResponse } from 'next/server';

import { PasswordConfirmationRequiredError } from '@/features/auth/errors';
import {
  requirePermission,
  requireRecentPassword,
} from '@/features/auth/request-user';
import {
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { ResolvedReturnRequest } from '@/features/orders/types';
import { decideReturnRequestSchema } from '@/features/orders/validators';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Resolve a return or exchange request
 * @description Approve or reject a request (admin or employee only). An approved return puts the requested units back in stock and refunds them, an approved exchange does neither. An approval needs a recent password.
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
    const user = await requirePermission({ returnRequest: ['review'] });

    const { id } = await params;
    const data = await readBody(request, decideReturnRequestSchema);
    if (data.status === 'APPROVED') await requireRecentPassword();

    const returnRequest = await orderService.resolveReturnRequest(
      id,
      user.id,
      data,
    );

    return NextResponse.json<ResolvedReturnRequest>(returnRequest);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error resolving return request:',
      message: 'Failed to resolve return request',
      statuses: {
        403: [PasswordConfirmationRequiredError],
        404: [ReturnRequestNotFoundError],
        409: [ReturnRequestAlreadyResolvedError],
      },
    });
  }
}
