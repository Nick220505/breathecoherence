import { NextRequest, NextResponse } from 'next/server';

import { ScheduleBlockNotAllowedError } from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import { updateScheduleBlocksSchema } from '@/features/appointments/validators';
import { requirePermission } from '@/features/auth/request-user';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Block or unblock hours of a date
 * @description Close or reopen hours of a single date in the authenticated therapist's schedule.
 * @body UpdateScheduleBlocks
 * @response 204
 * @openapi
 */
export async function PUT(request: NextRequest) {
  try {
    const user = await requirePermission(
      { schedule: ['manage'] },
      'Therapist access required',
    );

    const data = await readBody(request, updateScheduleBlocksSchema);

    await appointmentService.updateScheduleBlocks(user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating therapist schedule blocks:',
      message: 'Failed to update therapist schedule blocks',
      statuses: { 409: [ScheduleBlockNotAllowedError] },
    });
  }
}
