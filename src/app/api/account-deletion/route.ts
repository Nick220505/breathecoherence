import { NextRequest, NextResponse } from 'next/server';

import { IncorrectPasswordError } from '@/features/auth/errors';
import { requireUser } from '@/features/auth/request-user';
import { authService } from '@/features/auth/service';
import { currentPasswordSchema } from '@/features/auth/validators';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import {
  StaffAccountDeletionError,
  UserHasOpenOrdersError,
  UserHasUpcomingAppointmentsError,
} from '@/features/users/errors';
import { userService } from '@/features/users/service';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Delete the own account
 * @description Delete the account of the customer who is signed in, after checking the password. Orders and past appointments stay without the account. Fails while the customer has an order in progress or an upcoming appointment.
 * @body CurrentPassword
 * @response 204
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const { id } = await requireUser();
    const data = await readBody(request, currentPasswordSchema);

    await authService.confirmPassword(data);
    await userService.deleteOwnAccount(id);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error deleting an account:',
      message: 'Failed to delete the account',
      statuses: {
        400: [IncorrectPasswordError],
        403: [StaffAccountDeletionError],
        409: [UserHasOpenOrdersError, UserHasUpcomingAppointmentsError],
        429: [TooManyRequestsError],
      },
    });
  }
}
