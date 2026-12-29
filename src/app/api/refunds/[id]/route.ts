import { NextRequest, NextResponse } from 'next/server';

import { PasswordConfirmationRequiredError } from '@/features/auth/errors';
import {
  requirePermission,
  requireRecentPassword,
} from '@/features/auth/request-user';
import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
} from '@/features/refunds/errors';
import { refundService } from '@/features/refunds/service';
import type { OrderRefund } from '@/features/refunds/types';
import { refundActionSchema } from '@/features/refunds/validators';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Finish a refund
 * @description Send an unfinished refund to Stripe or PayPal again, or record that the money was given back by hand (admin or employee only). Needs a recent password.
 * @pathParams id
 * @body RefundAction
 * @response OrderRefund
 * @responseDescription The refund after the action. A refund that the provider rejected again comes back as FAILED.
 * @openapi
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<'/api/refunds/[id]'>,
) {
  try {
    const user = await requirePermission({ refund: ['manage'] });

    const { id } = await params;
    const data = await readBody(request, refundActionSchema);
    await requireRecentPassword();

    const refund = await refundService.applyAction(id, data, user.id);

    return NextResponse.json<OrderRefund>(refund);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error finishing a refund:',
      message: 'Failed to finish the refund',
      statuses: {
        403: [PasswordConfirmationRequiredError],
        404: [RefundNotFoundError],
        409: [RefundActionNotAllowedError],
      },
    });
  }
}
