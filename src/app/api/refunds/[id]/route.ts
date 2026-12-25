import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
} from '@/features/refunds/errors';
import { refundService } from '@/features/refunds/service';
import type { OrderRefund } from '@/features/refunds/types';
import { refundActionSchema } from '@/features/refunds/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Finish a refund
 * @description Send an unfinished refund to Stripe or PayPal again, or record that the money was given back by hand (admin or employee only)
 * @pathParams id
 * @body RefundAction
 * @response OrderRefund
 * @responseDescription The refund after the action. A refund that the provider rejected again comes back as FAILED.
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

    if (!hasPermission(session.user.role, { refund: ['manage'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = refundActionSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const refund = await refundService.applyAction(id, data, session.user.id);

    return NextResponse.json<OrderRefund>(refund);
  } catch (error) {
    if (
      error instanceof RefundNotFoundError ||
      error instanceof RefundActionNotAllowedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: error instanceof RefundNotFoundError ? 404 : 409 },
      );
    }
    reportError('Error finishing a refund:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to finish the refund' },
      { status: 500 },
    );
  }
}
