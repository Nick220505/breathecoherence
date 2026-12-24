import { createHash, timingSafeEqual } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';

import { reportError } from './error-alerts';
import type { ErrorResponse } from './types';

const hashText = (text: string) => createHash('sha256').update(text).digest();

export function rejectUnauthorizedCron(
  request: NextRequest,
): NextResponse<ErrorResponse> | undefined {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    reportError('CRON_SECRET environment variable is not configured');
    return NextResponse.json<ErrorResponse>(
      { error: 'Scheduled jobs are not configured' },
      { status: 500 },
    );
  }

  const authorization = request.headers.get('authorization') ?? '';
  const isAuthorized = timingSafeEqual(
    hashText(authorization),
    hashText(`Bearer ${cronSecret}`),
  );
  if (isAuthorized) return undefined;

  return NextResponse.json<ErrorResponse>(
    { error: 'Authentication required' },
    { status: 401 },
  );
}
