import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
import {
  CategoryHasProductsError,
  CategoryNameAlreadyExistsError,
  CategoryNotFoundError,
} from '@/features/categories/errors';
import type { Category } from '@/features/categories/schema';
import { categoryService } from '@/features/categories/service';
import { categorySchema } from '@/features/categories/validators';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Update category
 * @description Update an existing category (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @body CategoryInput
 * @response Category
 * @responseDescription Updated category record
 * @openapi
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<'/api/categories/[id]'>,
) {
  try {
    await requirePermission({ category: ['manage'] });

    const { id } = await params;
    const data = await readBody(request, categorySchema);

    const locale = getRequestLocale(request);
    const category = await categoryService.update(id, data, locale);

    return NextResponse.json<Category>(category);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating category:',
      message: 'Failed to update category',
      statuses: {
        404: [CategoryNotFoundError],
        409: [CategoryNameAlreadyExistsError],
      },
    });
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
  { params }: RouteContext<'/api/categories/[id]'>,
) {
  try {
    await requirePermission({ category: ['manage'] });

    const locale = getRequestLocale(request);
    const { id } = await params;

    await categoryService.delete(id, locale);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error deleting category:',
      message: 'Failed to delete category',
      statuses: {
        404: [CategoryNotFoundError],
        409: [CategoryHasProductsError],
      },
    });
  }
}
