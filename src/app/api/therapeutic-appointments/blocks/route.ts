import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { ScheduleBlockNotAllowedError } from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import { updateScheduleBlocksSchema } from '@/features/appointments/validators';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Block or unblock hours of a date
 * @description Close or reopen hours of a single date in the authenticated therapist's schedule.
 * @body UpdateScheduleBlocks
 * @response 204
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
    const { success, data, error } = updateScheduleBlocksSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await appointmentService.updateScheduleBlocks(session.user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ScheduleBlockNotAllowedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }

    reportError('Error updating therapist schedule blocks:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update therapist schedule blocks' },
      { status: 500 },
    );
  }
}
