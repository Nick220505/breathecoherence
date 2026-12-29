import { NextRequest, NextResponse } from 'next/server';

import type { AbandonedOrdersRunResult } from '@/features/orders/types';
import { paymentService } from '@/features/payments/service';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { toErrorResponse } from '@/lib/route-errors';

/**
 * Cancel the online orders that were never paid
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Cancels the card and PayPal orders that were not paid in 24 hours, together with their card payment.
 * @response AbandonedOrdersRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const runResult = await paymentService.cancelAbandonedOrders();

    return NextResponse.json<AbandonedOrdersRunResult>(runResult);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error cancelling abandoned orders:',
      message: 'Failed to cancel abandoned orders',
    });
  }
}
