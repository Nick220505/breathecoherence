import { connection, NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';
import { appointmentWeekQuerySchema } from '@/features/appointments/validators';
import { requirePermission } from '@/features/auth/request-user';
import { parseInput, toErrorResponse } from '@/lib/route-errors';

/**
 * Get the authenticated therapist's appointment details
 * @description Retrieve customer names and emails for the authenticated therapist's own appointments.
 * @query AppointmentWeekQuery
 * @response TherapistAppointmentDetails[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const user = await requirePermission(
      { schedule: ['manage'] },
      'Therapist access required',
    );

    const { weekStart } = parseInput(
      {
        weekStart: request.nextUrl.searchParams.get('weekStart'),
      },
      appointmentWeekQuerySchema,
      'Invalid week start date',
    );

    const appointments =
      await appointmentService.getTherapistAppointmentsForWeek(
        user.id,
        weekStart,
      );

    return NextResponse.json<TherapistAppointmentDetails[]>(appointments);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching therapist appointment details:',
      message: 'Failed to fetch therapist appointment details',
    });
  }
}
