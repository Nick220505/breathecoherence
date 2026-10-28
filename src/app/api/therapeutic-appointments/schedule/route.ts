import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { appointmentService } from '@/features/appointments/service';
import type { ScheduleSlot } from '@/features/appointments/types';
import { updateScheduleSchema } from '@/features/appointments/validators';
import { authService } from '@/features/auth/service';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get the authenticated therapist's weekly schedule
 * @description Retrieve the weekly schedule for the authenticated therapist.
 * @response ScheduleSlot[]
 * @openapi
 */
export async function GET() {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'THERAPIST') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Therapist access required' },
        { status: 403 },
      );
    }

    const schedule = await appointmentService.getSchedule(session.user.id);

    return NextResponse.json<ScheduleSlot[]>(schedule);
  } catch (error) {
    console.error('Error fetching therapist schedule:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch therapist schedule' },
      { status: 500 },
    );
  }
}

/**
 * Replace the authenticated therapist's weekly schedule
 * @description Save the weekly schedule for the authenticated therapist.
 * @body UpdateSchedule
 * @response ScheduleSlot[]
 * @openapi
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'THERAPIST') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Therapist access required' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } = updateScheduleSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const schedule = await appointmentService.updateSchedule(
      session.user.id,
      data,
    );

    return NextResponse.json<ScheduleSlot[]>(schedule);
  } catch (error) {
    console.error('Error updating therapist schedule:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update therapist schedule' },
      { status: 500 },
    );
  }
}
