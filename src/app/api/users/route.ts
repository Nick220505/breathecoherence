import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { userService } from '@/features/users/service';
import { createUserSchema } from '@/features/users/validators';
import type { UserSummary } from '@/features/users/types';
import type { ErrorResponse } from '@/lib/types';

export async function GET() {
  try {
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

export async function POST(request: NextRequest) {
  try {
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
