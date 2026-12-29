import { NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import type { ScheduleSlot } from '@/features/appointments/types';
import { updateScheduleSchema } from '@/features/appointments/validators';
import { requirePermission } from '@/features/auth/request-user';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Replace the authenticated therapist's weekly schedule
 * @description Save the weekly schedule for the authenticated therapist.
 * @body UpdateSchedule
 * @response ScheduleSlot[]
 * @openapi
 */
export async function PUT(request: NextRequest) {
  try {
    const user = await requirePermission(
      { schedule: ['manage'] },
      'Therapist access required',
    );

    const data = await readBody(request, updateScheduleSchema);

    const schedule = await appointmentService.updateSchedule(user.id, data);

    return NextResponse.json<ScheduleSlot[]>(schedule);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating therapist schedule:',
      message: 'Failed to update therapist schedule',
    });
  }
}
