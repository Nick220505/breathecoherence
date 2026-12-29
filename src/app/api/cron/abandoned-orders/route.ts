import { NextRequest, NextResponse } from 'next/server';

import { jobService } from '@/features/jobs/service';
import type { UnpaidOrdersRunResult } from '@/features/orders/types';
import { paymentService } from '@/features/payments/service';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Settle the online orders that look unpaid
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Asks Stripe and PayPal about the orders that were not paid in 24 hours, confirms the ones that were paid and cancels the others, together with their card payment.
 * @response UnpaidOrdersRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const runResult = await jobService.run('abandoned-orders', () =>
      paymentService.settleUnpaidOrders(),
    );

    return NextResponse.json<UnpaidOrdersRunResult>(runResult);
  } catch (error) {
    reportError('Error settling unpaid orders:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to settle unpaid orders' },
      { status: 500 },
    );
  }
}
