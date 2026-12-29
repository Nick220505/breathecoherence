import { NextRequest, NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import type { ExpiredSessionsRunResult } from '@/features/auth/types';
import { jobService } from '@/features/jobs/service';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Delete the sessions that ended
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Deletes the sessions that expired, together with their IP address and browser.
 * @response ExpiredSessionsRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const runResult = await jobService.run('expired-sessions', () =>
      authService.deleteExpiredSessions(),
    );

    return NextResponse.json<ExpiredSessionsRunResult>(runResult);
  } catch (error) {
    reportError('Error deleting expired sessions:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete expired sessions' },
      { status: 500 },
    );
  }
}
