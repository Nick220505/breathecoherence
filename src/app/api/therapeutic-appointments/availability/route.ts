import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { getDayOfWeek } from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';
import { appointmentWeekQuerySchema } from '@/features/appointments/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get appointment slots for a week
 * @description Retrieve the available, booked and blocked slots of every therapist without customer information. Public endpoint.
 * @response ScheduledAppointmentSlot[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  const { success, data, error } = appointmentWeekQuerySchema.safeParse({
    weekStart: request.nextUrl.searchParams.get('weekStart'),
  });

  if (!success || getDayOfWeek(data.weekStart) !== 1) {
    return NextResponse.json<ErrorResponse>(
      {
        error: 'Invalid week start date',
        ...(success ? {} : { details: z.flattenError(error) }),
      },
      { status: 400 },
    );
  }

  try {
    const slots = await appointmentService.getSlotsForWeek(data.weekStart);

    return NextResponse.json<ScheduledAppointmentSlot[]>(slots);
  } catch (error) {
    reportError('Error fetching appointment slots:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch appointment slots' },
      { status: 500 },
    );
  }
}
