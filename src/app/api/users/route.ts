import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import { userService } from '@/features/users/service';
import { createUserSchema } from '@/features/users/validators';
import type { UserSummary } from '@/features/users/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get all users
 * @description Retrieve a list of all users
 * @response UserSummary[]
 * @responseDescription Array of user summaries
 * @openapi
 */
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'ADMIN') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const users = await userService.getAll();

    return NextResponse.json<UserSummary[]>(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch users' },
      { status: 500 },
    );
  }
}

/**
 * Create a new user
 * @description Create a new user account
 * @body CreateUser
 * @response 201:UserSummary
 * @responseDescription Created user record
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'ADMIN') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } = createUserSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const user = await userService.create(data);
    revalidateTag('users', 'max');

    return NextResponse.json<UserSummary>(user, { status: 201 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create user' },
      { status: 500 },
    );
  }
}
