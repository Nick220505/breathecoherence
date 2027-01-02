import { connection, NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';
import { appointmentWeekQuerySchema } from '@/features/appointments/validators';
import { parseInput, toErrorResponse } from '@/lib/route-errors';

/**
 * Get appointment slots for a week
 * @description Retrieve the available, booked and blocked slots of every therapist without customer information. Public endpoint.
 * @query AppointmentWeekQuery
 * @response ScheduledAppointmentSlot[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const { weekStart } = parseInput(
      {
        weekStart: request.nextUrl.searchParams.get('weekStart'),
      },
      appointmentWeekQuerySchema,
      'Invalid week start date',
    );
    const slots = await appointmentService.getSlotsForWeek(weekStart);

    return NextResponse.json<ScheduledAppointmentSlot[]>(slots);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching appointment slots:',
      message: 'Failed to fetch appointment slots',
    });
  }
}
