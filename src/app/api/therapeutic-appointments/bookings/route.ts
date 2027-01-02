import { NextRequest, NextResponse } from 'next/server';

import {
  AppointmentSlotUnavailableError,
  TooManyAppointmentsError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import type { AppointmentBookingConfirmation } from '@/features/appointments/types';
import { createAppointmentSchema } from '@/features/appointments/validators';
import { requirePermission } from '@/features/auth/request-user';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Book a therapeutic appointment
 * @description Create a one-hour appointment for the authenticated customer. The date and the number of upcoming appointments are limited.
 * @body CreateAppointment
 * @response 201:AppointmentBookingConfirmation
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission(
      { appointment: ['book'] },
      'Customer access required',
    );

    const data = await readBody(request, createAppointmentSchema);

    const appointment = await appointmentService.createBooking(
      data,
      user.id,
      getRequestLocale(request),
    );

    return NextResponse.json<AppointmentBookingConfirmation>(appointment, {
      status: 201,
    });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error booking therapeutic appointment:',
      message: 'Failed to book therapeutic appointment',
      statuses: {
        409: [AppointmentSlotUnavailableError, TooManyAppointmentsError],
        429: [TooManyRequestsError],
      },
    });
  }
}
