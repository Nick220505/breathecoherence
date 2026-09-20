import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getLocale } from 'next-intl/server';

import { auth } from '@/auth';
import { categoryService } from '@/features/categories/service';
import {
  createCategorySchema,
  type CreateCategory,
} from '@/features/categories/validators';
import type { Category } from '@/features/categories/schema';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get all categories
 * @description Retrieve a list of all categories
 * @response Category[]
 * @responseDescription Array of categories
 * @openapi
 */
export async function GET() {
  try {
    const locale = await getLocale();
    const categories = await categoryService.getAll(locale);

    return NextResponse.json<Category[]>(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch categories' },
      { status: 500 },
    );
  }
}

/**
 * Create a new category
 * @description Create a new category (admin only)
 * @body CreateCategory
 * @response 201:Category
 * @responseDescription Created category record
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
    const { success, data, error } = createCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = await getLocale();
    const category = await categoryService.create(data, locale);
    revalidateTag('categories', 'max');

    return NextResponse.json<Category>(category, { status: 201 });
  } catch (error) {
    console.error('Error creating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create category' },
      { status: 500 },
    );
  }
}
