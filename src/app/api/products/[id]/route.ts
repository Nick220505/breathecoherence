import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/features/auth/request-user';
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
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    return toErrorResponse(error, {
      title: 'Error fetching product:',
      message: 'Failed to fetch product',
      statuses: { 404: [ProductNotFoundError] },
    });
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
    const user = await requirePermission({ product: ['update'] });

    const { id } = await params;
    const data = await readBody(request, updateProductSchema);

    const locale = getRequestLocale(request);
    const product = await productService.update(id, data, locale, user.id);

    return NextResponse.json<Product>(product);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating product:',
      message: 'Failed to update product',
      statuses: {
        404: [ProductNotFoundError],
        409: [ProductNameAlreadyExistsError, ProductStockChangedError],
      },
    });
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
    await requirePermission({ product: ['change-status'] });

    const { id } = await params;
    const data = await readBody(request, updateProductStatusSchema);

    const locale = getRequestLocale(request);
    const product = await productService.updateStatus(id, data, locale);

    return NextResponse.json<Product>(product);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating product status:',
      message: 'Failed to update product status',
      statuses: { 404: [ProductNotFoundError] },
    });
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
    const user = await requirePermission({ product: ['delete'] });

    const locale = getRequestLocale(request);
    const { id } = await params;

    await productService.delete(id, locale, user.id);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error deleting product:',
      message: 'Failed to delete product',
      statuses: { 404: [ProductNotFoundError], 409: [ProductHasOrdersError] },
    });
  }
}
