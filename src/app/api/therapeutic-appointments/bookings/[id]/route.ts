import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import {
  AppointmentNotFoundError,
  AppointmentSlotUnavailableError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import type { ManageAppointmentResult } from '@/features/appointments/types';
import { customerAppointmentChangeSchema } from '@/features/appointments/validators';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Cancel or reschedule a customer appointment
 * @description Update an appointment owned by the authenticated customer.
 * @pathParams id
 * @body CustomerAppointmentChange
 * @response ManageAppointmentResult
 * @openapi
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<'/api/therapeutic-appointments/bookings/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { appointment: ['book'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Customer access required' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } =
      customerAppointmentChangeSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const { id } = await params;
    const appointment = await appointmentService.manageCustomerBooking({
      appointmentId: id,
      customerId: session.user.id,
      change: data,
      locale: getRequestLocale(request),
    });

    return NextResponse.json<ManageAppointmentResult>(appointment);
  } catch (error) {
    if (error instanceof TooManyRequestsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 429 },
      );
    }
    if (error instanceof AppointmentNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 404 },
      );
    }

    if (error instanceof AppointmentSlotUnavailableError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }

    reportError('Error updating therapeutic appointment:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update therapeutic appointment' },
      { status: 500 },
    );
  }
}
