import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { UserExistsError, EmailSendFailedError } from '@/features/auth/errors';
import { registerSchema, type Register } from '@/features/auth/validators';
import type { AuthUser } from '@/features/auth/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * User registration
 * @description Register a new user account
 * @body Register
 * @response 201:AuthUser
 * @responseDescription Created user information
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { success, data, error } = registerSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const user = await authService.register(data);

    return NextResponse.json<AuthUser>(user, { status: 201 });
  } catch (error) {
    if (error instanceof UserExistsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 409 },
      );
    }
    if (error instanceof EmailSendFailedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 500 },
      );
    }
    console.error('Error registering user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to register user' },
      { status: 500 },
    );
  }
}
