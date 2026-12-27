import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import {
  ProductHasOrdersError,
  ProductNameAlreadyExistsError,
  ProductNotFoundError,
  ProductStockChangedError,
} from '@/features/products/errors';
import type { Product } from '@/features/products/schema';
import { productService } from '@/features/products/service';
import type { PublicProduct } from '@/features/products/types';
import {
  updateProductSchema,
  updateProductStatusSchema,
} from '@/features/products/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get product by ID
 * @description Retrieve a single product on sale by its ID. Public endpoint. Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @response PublicProduct
 * @responseDescription Product details
 * @openapi
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    const locale = getRequestLocale(request);
    const { id } = await params;

    const product = await productService.getActiveById(id, locale);

    return NextResponse.json<PublicProduct>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    reportError('Error fetching product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch product' },
      { status: 500 },
    );
  }
}

/**
 * Update product
 * @description Update an existing product (staff only). The stock changes only with `stockChange`, which fails when the current stock is not the one in `from`. Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @body UpdateProduct
 * @response Product
 * @responseDescription Updated product record
 * @openapi
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { product: ['update'] })) {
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

    const locale = getRequestLocale(request);
    const product = await productService.update(
      id,
      data,
      locale,
      session.user.id,
    );

    return NextResponse.json<Product>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof ProductNameAlreadyExistsError ||
      error instanceof ProductStockChangedError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error updating product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update product' },
      { status: 500 },
    );
  }
}

/**
 * Update product status
 * @description Activate or deactivate a product (admin only). Inactive products are not offered in the store. Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @body UpdateProductStatus
 * @response Product
 * @responseDescription Updated product record
 * @openapi
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { product: ['change-status'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = updateProductStatusSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = getRequestLocale(request);
    const product = await productService.updateStatus(id, data, locale);

    return NextResponse.json<Product>(product);
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    reportError('Error updating product status:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update product status' },
      { status: 500 },
    );
  }
}

/**
 * Delete product
 * @description Delete a product (admin only). Accepts an optional `locale` query parameter (`en` or `es`).
 * @pathParams id
 * @response 204
 * @responseDescription Product deleted
 * @openapi
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<'/api/products/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { product: ['delete'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const locale = getRequestLocale(request);
    const { id } = await params;

    await productService.delete(id, locale, session.user.id);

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
    reportError('Error deleting product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete product' },
      { status: 500 },
    );
  }
}
