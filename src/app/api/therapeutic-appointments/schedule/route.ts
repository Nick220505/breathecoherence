import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { appointmentService } from '@/features/appointments/service';
import type { ScheduleSlot } from '@/features/appointments/types';
import { updateScheduleSchema } from '@/features/appointments/validators';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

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

    if (!hasPermission(session.user.role, { schedule: ['manage'] })) {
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
    reportError('Error updating therapist schedule:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update therapist schedule' },
      { status: 500 },
    );
  }
}
