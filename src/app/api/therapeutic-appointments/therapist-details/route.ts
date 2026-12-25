import { connection, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { getDayOfWeek } from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';
import { appointmentWeekQuerySchema } from '@/features/appointments/validators';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get the authenticated therapist's appointment details
 * @description Retrieve customer names and emails for the authenticated therapist's own appointments.
 * @response TherapistAppointmentDetails[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { schedule: ['manage'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Therapist access required' },
        { status: 403 },
      );
    }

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

    const appointments =
      await appointmentService.getTherapistAppointmentsForWeek(
        session.user.id,
        data.weekStart,
      );

    return NextResponse.json<TherapistAppointmentDetails[]>(appointments);
  } catch (error) {
    reportError('Error fetching therapist appointment details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch therapist appointment details' },
      { status: 500 },
    );
  }
}
