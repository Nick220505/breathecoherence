import { NextRequest, NextResponse } from 'next/server';

import { IncorrectPasswordError } from '@/features/auth/errors';
import { requireUser } from '@/features/auth/request-user';
import { authService } from '@/features/auth/service';
import { currentPasswordSchema } from '@/features/auth/validators';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Confirm the password
 * @description Check the password of the person who is signed in. Refunds and changes to accounts ask for it when the last sign-in or confirmation was more than 15 minutes ago.
 * @body CurrentPassword
 * @response 204
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    await requireUser();
    const data = await readBody(request, currentPasswordSchema);

    await authService.confirmPassword(data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error confirming a password:',
      message: 'Failed to confirm the password',
      statuses: {
        400: [IncorrectPasswordError],
        429: [TooManyRequestsError],
      },
    });
  }
}
