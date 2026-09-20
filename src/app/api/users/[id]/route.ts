import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import { userService } from '@/features/users/service';
import { updateUserSchema } from '@/features/users/validators';
import type { UserSummary } from '@/features/users/types';
import { UserNotFoundError } from '@/features/users/errors';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get user by ID
 * @description Retrieve a specific user by their ID
 * @param id - User ID
 * @response UserSummary
 * @responseDescription User details
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params;
    const user = await userService.getById(id);

    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error fetching user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch user' },
      { status: 500 },
    );
  }
}

/**
 * Update user by ID
 * @description Update a specific user's information
 * @param id - User ID
 * @body UpdateUser
 * @response UserSummary
 * @responseDescription Updated user details
 * @openapi
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = updateUserSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const user = await userService.update(id, data);
    revalidateTag('users', 'max');

    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error updating user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update user' },
      { status: 500 },
    );
  }
}

/**
 * Delete user by ID
 * @description Delete a specific user
 * @param id - User ID
 * @response UserSummary
 * @responseDescription Deleted user details
 * @openapi
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const { id } = await params;
    const user = await userService.delete(id);
    revalidateTag('users', 'max');

    return NextResponse.json<UserSummary>(user);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error deleting user:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete user' },
      { status: 500 },
    );
  }
}
