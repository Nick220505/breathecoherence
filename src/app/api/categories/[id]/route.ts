import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getLocale } from 'next-intl/server';

import { auth } from '@/auth';
import { categoryService } from '@/features/categories/service';
import {
  updateCategorySchema,
  type UpdateCategory,
} from '@/features/categories/validators';
import type { Category } from '@/features/categories/schema';
import { CategoryNotFoundError } from '@/features/categories/errors';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get category by ID
 * @description Retrieve a single category by its ID
 * @pathParams id
 * @response Category
 * @responseDescription Category details
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const locale = await getLocale();
    const { id } = await params;

    const category = await categoryService.getById(id, locale);

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error fetching category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch category' },
      { status: 500 },
    );
  }
}

/**
 * Update category
 * @description Update an existing category (admin only)
 * @pathParams id
 * @body UpdateCategory
 * @response Category
 * @responseDescription Updated category record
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
    const { success, data, error } = updateCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = await getLocale();
    const category = await categoryService.update(id, data, locale);
    revalidateTag('categories', 'max');
    revalidateTag('category', 'max');

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error updating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update category' },
      { status: 500 },
    );
  }
}

/**
 * Delete category
 * @description Delete a category (admin only)
 * @pathParams id
 * @response Category
 * @responseDescription Deleted category record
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

    const locale = await getLocale();
    const { id } = await params;

    const category = await categoryService.delete(id, locale);
    revalidateTag('categories', 'max');

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error deleting category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete category' },
      { status: 500 },
    );
  }
}
