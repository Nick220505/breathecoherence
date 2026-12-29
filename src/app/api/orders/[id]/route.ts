import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import {
  OrderNotFoundError,
  OrderStatusTransitionError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import { orderStatusUpdateSchema } from '@/features/orders/validators';
import { InsufficientStockError } from '@/features/products/errors';
import { returnService } from '@/features/returns/service';
import type { OrderDetails } from '@/features/returns/types';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get order by ID
 * @description Retrieve a single order with its items and products. Accepts an optional `locale` query parameter (`en` or `es`) for the names of the products and essences.
 * @pathParams id
 * @response OrderDetails
 * @responseDescription Order details with items, products and return requests
 * @openapi
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<'/api/orders/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { id } = await params;
    const userId = hasPermission(session.user.role, { order: ['view-all'] })
      ? undefined
      : session.user.id;
    const order = await returnService.getOrderDetails(
      id,
      getRequestLocale(request),
      userId,
    );

    return NextResponse.json<OrderDetails>(order);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    reportError('Error fetching order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch order' },
      { status: 500 },
    );
  }
}

/**
 * Update order status
 * @description Update the status of an order (admin and employee only)
 * @pathParams id
 * @body OrderStatusUpdate
 * @response OrderWithItemsAndProducts
 * @responseDescription Updated order details
 * @openapi
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<'/api/orders/[id]'>,
) {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (!hasPermission(session.user.role, { order: ['update-status'] })) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = orderStatusUpdateSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const order = await orderService.updateStatus(id, data, session.user.id);

    return NextResponse.json<OrderWithItemsAndProducts>(order);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (
      error instanceof OrderStatusTransitionError ||
      error instanceof InsufficientStockError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    reportError('Error updating order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update order' },
      { status: 500 },
    );
  }
}
