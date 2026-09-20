import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { InvalidVerificationError } from '@/features/auth/errors';
import { verifySchema, type Verify } from '@/features/auth/validators';
import type { UserSummary } from '@/features/users/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * Verify user email
 * @description Verify a user's email address with verification code
 * @body Verify
 * @response UserSummary
 * @responseDescription Verified user information
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { success, data, error } = verifySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const user = await authService.verify(data);

    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof InvalidVerificationError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 400 },
      );
    }
    console.error('Error verifying user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to verify user' },
      { status: 500 },
    );
  }
}
