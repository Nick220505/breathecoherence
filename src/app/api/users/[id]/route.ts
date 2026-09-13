import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { userService } from '@/features/users/service';
import { updateUserSchema } from '@/features/users/validators';
import type { UserSummary } from '@/features/users/types';
import { UserNotFoundError } from '@/features/users/errors';
import type { ErrorResponse } from '@/lib/types';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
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
