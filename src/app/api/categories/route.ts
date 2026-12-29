import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
import { CategoryNameAlreadyExistsError } from '@/features/categories/errors';
import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { categorySchema } from '@/features/categories/validators';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    return toErrorResponse(error, {
      title: 'Error fetching categories:',
      message: 'Failed to fetch categories',
    });
  }
}

/**
 * Create a new category
 * @description Create a new category (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @body CategoryInput
 * @response 201:Category
 * @responseDescription Created category record
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    await requirePermission({ category: ['manage'] });

    const data = await readBody(request, categorySchema);

    const locale = getRequestLocale(request);
    const category = await categoryService.create(data, locale);

    return NextResponse.json<Category>(category, { status: 201 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating category:',
      message: 'Failed to create category',
      statuses: { 409: [CategoryNameAlreadyExistsError] },
    });
  }
}
