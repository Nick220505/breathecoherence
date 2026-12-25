import { createHash, timingSafeEqual } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { AppointmentReminderRunResult } from '@/features/appointments/types';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

const hashText = (text: string) => createHash('sha256').update(text).digest();

/**
 * Send customer reminders for the appointments of today and tomorrow
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Each appointment is reminded once.
 * @response AppointmentReminderRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    reportError('CRON_SECRET environment variable is not configured');
    return NextResponse.json<ErrorResponse>(
      { error: 'Scheduled reminders are not configured' },
      { status: 500 },
    );
  }

  const authorization = request.headers.get('authorization') ?? '';
  const isAuthorized = timingSafeEqual(
    hashText(authorization),
    hashText(`Bearer ${cronSecret}`),
  );

  if (!isAuthorized) {
    return NextResponse.json<ErrorResponse>(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  try {
    const reminderResult = await appointmentService.sendDailyReminders();

    return NextResponse.json<AppointmentReminderRunResult>(reminderResult);
  } catch (error) {
    reportError('Error sending appointment reminders:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to send appointment reminders' },
      { status: 500 },
    );
  }
}
