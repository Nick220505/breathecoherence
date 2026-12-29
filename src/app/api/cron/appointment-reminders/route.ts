import { NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { AppointmentReminderRunResult } from '@/features/appointments/types';
import { jobService } from '@/features/jobs/service';
import { rejectUnauthorizedCron } from '@/lib/cron-auth';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Send customer reminders for the appointments of today and tomorrow
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token. Each appointment is reminded once.
 * @response AppointmentReminderRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const rejection = rejectUnauthorizedCron(request);
  if (rejection) return rejection;

  try {
    const reminderResult = await jobService.run('appointment-reminders', () =>
      appointmentService.sendDailyReminders(),
    );

    return NextResponse.json<AppointmentReminderRunResult>(reminderResult);
  } catch (error) {
    reportError('Error sending appointment reminders:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to send appointment reminders' },
      { status: 500 },
    );
  }
}
