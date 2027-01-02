import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
import { ProductNameAlreadyExistsError } from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { createProductSchema } from '@/features/products/validators';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Create a new product
 * @description Create a new product (admin and employee only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @body CreateProduct
 * @response 201:Product
 * @responseDescription Created product record
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission({ product: ['create'] });

    const data = await readBody(request, createProductSchema);

    const locale = getRequestLocale(request);
    const product = await productService.create(data, locale, user.id);

    return NextResponse.json<Product>(product, { status: 201 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error creating product:',
      message: 'Failed to create product',
      statuses: { 409: [ProductNameAlreadyExistsError] },
    });
  }
}
