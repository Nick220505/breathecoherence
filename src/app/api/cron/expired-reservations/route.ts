import { NextRequest, NextResponse } from 'next/server';

import { jobService } from '@/features/jobs/service';
import { orderService } from '@/features/orders/service';
import type { ReservationExpiryRunResult } from '@/features/orders/types';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Cancel the orders that nobody collected in time
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Cancels the unpaid orders whose reservation ended before today and puts their items back in stock.
 * @response ReservationExpiryRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const expiryResult = await jobService.run('expired-reservations', () =>
      orderService.cancelExpiredReservations(),
    );

    return NextResponse.json<ReservationExpiryRunResult>(expiryResult);
  } catch (error) {
    reportError('Error cancelling expired reservations:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to cancel expired reservations' },
      { status: 500 },
    );
  }
}
