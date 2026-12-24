import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from '@/features/categories/errors';
import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { updateCategorySchema } from '@/features/categories/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get category by ID
 * @description Retrieve a single category by its ID. Public endpoint. Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @response Category
 * @responseDescription Category details
 * @openapi
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const locale = getRequestLocale(request);
    const { id } = await params;

    const category = await categoryService.getById(id, locale);

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    reportError('Error fetching category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch category' },
      { status: 500 },
    );
  }
}

/**
 * Update category
 * @description Update an existing category (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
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

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = updateCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = getRequestLocale(request);
    const category = await categoryService.update(id, data, locale);
    revalidatePath('/', 'layout');

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof CategoryNameAlreadyExistsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error updating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update category' },
      { status: 500 },
    );
  }
}

/**
 * Delete category
 * @description Delete a category (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @response 204
 * @responseDescription Category deleted
 * @openapi
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const locale = getRequestLocale(request);
    const { id } = await params;

    await categoryService.delete(id, locale);
    revalidatePath('/', 'layout');

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof CategoryHasProductsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error deleting category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete category' },
      { status: 500 },
    );
  }
}
