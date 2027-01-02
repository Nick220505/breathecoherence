import { NextRequest, NextResponse } from 'next/server';

import { appointmentService } from '@/features/appointments/service';
import { readAppointmentNotificationsSchema } from '@/features/appointments/validators';
import { requireUser } from '@/features/auth/request-user';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Mark appointment notifications as read
 * @description Mark appointment notifications of the authenticated user as read. Notifications of other users are ignored.
 * @body ReadAppointmentNotifications
 * @response 204
 * @openapi
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();

    const data = await readBody(request, readAppointmentNotificationsSchema);

    await appointmentService.markNotificationsAsRead(user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error marking appointment notifications as read:',
      message: 'Failed to mark appointment notifications as read',
    });
  }
}
