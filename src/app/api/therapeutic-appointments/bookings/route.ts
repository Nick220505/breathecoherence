import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import {
  AppointmentSlotUnavailableError,
  TooManyAppointmentsError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import type { AppointmentBookingConfirmation } from '@/features/appointments/types';
import { createAppointmentSchema } from '@/features/appointments/validators';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Book a therapeutic appointment
 * @description Create a one-hour appointment for the authenticated customer. The date and the number of upcoming appointments are limited.
 * @body CreateAppointment
 * @response 201:AppointmentBookingConfirmation
 * @openapi
 */
export async function POST(request: NextRequest) {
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
    const { success, data, error } = createAppointmentSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const appointment = await appointmentService.createBooking(
      data,
      session.user.id,
      getRequestLocale(request),
    );

    return NextResponse.json<AppointmentBookingConfirmation>(appointment, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof TooManyRequestsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 429 },
      );
    }
    if (
      error instanceof AppointmentSlotUnavailableError ||
      error instanceof TooManyAppointmentsError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }

    reportError('Error booking therapeutic appointment:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to book therapeutic appointment' },
      { status: 500 },
    );
  }
}
