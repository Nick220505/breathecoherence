import { NextRequest, NextResponse } from 'next/server';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
} from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import { updateProductSchema } from '@/features/products/validators';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get product by ID
 * @description Retrieve a single product by its ID. Public endpoint.
 * @pathParams id
 * @response Product
 * @responseDescription Product details
 * @openapi
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const locale = await getLocale();
    const { id } = await params;

    const product = await productService.getById(id, locale);

    return NextResponse.json<Product>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    console.error('Error fetching product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch product' },
      { status: 500 },
    );
  }
}

/**
 * Update product
 * @description Update an existing product (admin only)
 * @pathParams id
 * @body UpdateProduct
 * @response Product
 * @responseDescription Updated product record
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
    const { success, data, error } = updateProductSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = await getLocale();
    const product = await productService.update(id, data, locale);

    return NextResponse.json<Product>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof ProductNameAlreadyExistsError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    console.error('Error updating product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update product' },
      { status: 500 },
    );
  }
}

/**
 * Delete product
 * @description Delete a product (admin only)
 * @pathParams id
 * @response 204
 * @responseDescription Product deleted
 * @openapi
 */
export async function DELETE(
  _request: NextRequest,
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

    const locale = await getLocale();
    const { id } = await params;

    await productService.delete(id, locale);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof ProductHasOrdersError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    console.error('Error deleting product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete product' },
      { status: 500 },
    );
  }
}
