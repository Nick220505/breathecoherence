import { NextRequest, NextResponse } from 'next/server';

import { jobService } from '@/features/jobs/service';
import { orderService } from '@/features/orders/service';
import type { ConfirmationRetryRunResult } from '@/features/orders/types';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Send the order confirmations that failed
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Sends the confirmation of the recent orders that never got theirs.
 * @response ConfirmationRetryRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const retryResult = await jobService.run('order-confirmations', () =>
      orderService.sendMissingConfirmations(),
    );

    return NextResponse.json<ConfirmationRetryRunResult>(retryResult);
  } catch (error) {
    reportError('Error sending missing order confirmations:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to send missing order confirmations' },
      { status: 500 },
    );
  }
}
