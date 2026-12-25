import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { CategoryNameAlreadyExistsError } from '@/features/categories/errors';
import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { createCategorySchema } from '@/features/categories/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get all categories
 * @description Retrieve a list of all categories. Public endpoint. Accepts an optional `locale` query parameter (`en` or `es`).
 * @response Category[]
 * @responseDescription Array of categories
 * @openapi
 */
export async function GET(request: NextRequest) {
  try {
    const locale = getRequestLocale(request);
    const categories = await categoryService.getAll(locale);

    return NextResponse.json<Category[]>(categories);
  } catch (error) {
    reportError('Error fetching categories:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch categories' },
      { status: 500 },
    );
  }
}

/**
 * Create a new category
 * @description Create a new category (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @body CreateCategory
 * @response 201:Category
 * @responseDescription Created category record
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const session = await authService.getSession();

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
    const { success, data, error } = createCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = getRequestLocale(request);
    const category = await categoryService.create(data, locale);
    revalidatePath('/', 'layout');

    return NextResponse.json<Category>(category, { status: 201 });
  } catch (error) {
    if (error instanceof CategoryNameAlreadyExistsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error creating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create category' },
      { status: 500 },
    );
  }
}
