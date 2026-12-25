import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { appointmentService } from '@/features/appointments/service';
import { readAppointmentNotificationsSchema } from '@/features/appointments/validators';
import { authService } from '@/features/auth/service';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Mark appointment notifications as read
 * @description Mark appointment notifications of the authenticated user as read. Notifications of other users are ignored.
 * @body ReadAppointmentNotifications
 * @response 204
 * @openapi
 */
export async function PATCH(request: NextRequest) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { success, data, error } =
      readAppointmentNotificationsSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await appointmentService.markNotificationsAsRead(session.user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    reportError('Error marking appointment notifications as read:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to mark appointment notifications as read' },
      { status: 500 },
    );
  }
}
