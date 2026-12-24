import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { userService } from '@/features/users/service';
import { updateLocaleSchema } from '@/features/users/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Save my language
 * @description Save the language of the signed-in person, used for the emails that are sent later
 * @body UpdateLocale
 * @response 204
 * @responseDescription Language saved
 * @openapi
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { success, data, error } = updateLocaleSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await userService.updateLocale(session.user.id, data.locale);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    reportError('Error saving the language of a person:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to save the language' },
      { status: 500 },
    );
  }
}
