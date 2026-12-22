import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { getDayOfWeek } from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import type { BookedAppointmentSlot } from '@/features/appointments/types';
import { appointmentWeekQuerySchema } from '@/features/appointments/validators';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get occupied appointment slots for a week
 * @description Retrieve occupied therapist slots without customer information. Public endpoint.
 * @response BookedAppointmentSlot[]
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
    const bookedSlots = await appointmentService.getBookedSlotsForWeek(
      data.weekStart,
    );

    return NextResponse.json<BookedAppointmentSlot[]>(bookedSlots);
  } catch (error) {
    console.error('Error fetching occupied appointment slots:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch occupied appointment slots' },
      { status: 500 },
    );
  }
}
