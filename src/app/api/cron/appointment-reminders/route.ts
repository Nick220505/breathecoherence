import { NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { AppointmentReminderRunResult } from '@/features/appointments/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * Create customer reminders for appointments scheduled tomorrow
 * @description Internal scheduled endpoint protected by the CRON_SECRET bearer token.
 * @response AppointmentReminderRunResult
 * @openapi
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error('CRON_SECRET environment variable is not configured');
    return NextResponse.json<ErrorResponse>(
      { error: 'Scheduled reminders are not configured' },
      { status: 500 },
    );
  }

  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json<ErrorResponse>(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  try {
    const reminderResult = await appointmentService.sendDailyReminders();

    return NextResponse.json<AppointmentReminderRunResult>(reminderResult);
  } catch (error) {
    console.error('Error creating appointment reminders:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create appointment reminders' },
      { status: 500 },
    );
  }
}
