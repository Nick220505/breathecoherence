import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import { userService } from '@/features/users/service';
import { UserNotFoundError } from '@/features/users/errors';
import {
  profileUpdateSchema,
  type ProfileUpdate,
} from '@/features/users/validators';
import type { ErrorResponse } from '@/lib/types';
import type { UserSummary } from '@/features/users/types';

/**
 * Get current user
 * @description Retrieve the currently authenticated user's profile
 * @response UserSummary
 * @responseDescription Current user details
 * @auth cookieAuth
 * @openapi
 */
export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json<ErrorResponse>(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  try {
    const user = await userService.getById(session.user.id);
    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error fetching current user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch account' },
      { status: 500 },
    );
  }
}

/**
 * Update current user profile
 * @description Update the currently authenticated user's profile information
 * @body ProfileUpdate
 * @response UserSummary
 * @responseDescription Updated user details
 * @auth cookieAuth
 * @openapi
 */
export async function PUT(request: Request) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json<ErrorResponse>(
      { error: 'Authentication required' },
      { status: 401 },
    );
  }

  try {
    const body = await request.json();
    const result = profileUpdateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const user = await userService.update(session.user.id, result.data);
    revalidateTag('users', 'max');

    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error updating current user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update account' },
      { status: 500 },
    );
  }
}
