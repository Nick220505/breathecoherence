import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  EmailNotVerifiedError,
  InvalidCredentialsError,
} from '@/features/auth/errors';
import { loginSchema } from '@/features/auth/validators';
import type { AuthUser } from '@/features/auth/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * User login
 * @description Authenticate a user with email and password
 * @body Login
 * @response AuthUser
 * @responseDescription Authenticated user information
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { success, data, error } = loginSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const user = await authService.login(data);

    return NextResponse.json<AuthUser>(user);
  } catch (error) {
    if (error instanceof InvalidCredentialsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 401 },
      );
    }
    if (error instanceof EmailNotVerifiedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 403 },
      );
    }
    console.error('Error logging in user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to log in' },
      { status: 500 },
    );
  }
}
