import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { ProductNameAlreadyExistsError } from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { createProductSchema } from '@/features/products/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get all products
 * @description Retrieve a list of the products on sale. Public endpoint. Accepts an optional `locale` query parameter (`en` or `es`).
 * @response Product[]
 * @responseDescription Array of products
 * @openapi
 */
export async function GET(request: NextRequest) {
  try {
    const locale = getRequestLocale(request);
    const products = await productService.getActive(locale);

    return NextResponse.json<Product[]>(products);
  } catch (error) {
    reportError('Error fetching products:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch products' },
      { status: 500 },
    );
  }
}

/**
 * Create a new product
 * @description Create a new product (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @body CreateProduct
 * @response 201:Product
 * @responseDescription Created product record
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

    if (session.user.role !== 'ADMIN' && session.user.role !== 'EMPLOYEE') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } = createProductSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = getRequestLocale(request);
    const product = await productService.create(data, locale);
    revalidatePath('/', 'layout');

    return NextResponse.json<Product>(product, { status: 201 });
  } catch (error) {
    if (error instanceof ProductNameAlreadyExistsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error creating product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create product' },
      { status: 500 },
    );
  }
}
