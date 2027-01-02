import { NextRequest, NextResponse } from 'next/server';

import {
  AppointmentNotFoundError,
  AppointmentSlotUnavailableError,
} from '@/features/appointments/errors';
import { appointmentService } from '@/features/appointments/service';
import type { ManageAppointmentResult } from '@/features/appointments/types';
import { customerAppointmentChangeSchema } from '@/features/appointments/validators';
import { requirePermission } from '@/features/auth/request-user';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requirePermission(
      { appointment: ['book'] },
      'Customer access required',
    );

    const data = await readBody(request, customerAppointmentChangeSchema);

    const { id } = await params;
    const appointment = await appointmentService.manageCustomerBooking({
      appointmentId: id,
      customerId: user.id,
      change: data,
      locale: getRequestLocale(request),
    });

    return NextResponse.json<ManageAppointmentResult>(appointment);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating therapeutic appointment:',
      message: 'Failed to update therapeutic appointment',
      statuses: {
        404: [AppointmentNotFoundError],
        409: [AppointmentSlotUnavailableError],
        429: [TooManyRequestsError],
      },
    });
  }
}
