import { NextRequest, NextResponse } from 'next/server';

import { PasswordConfirmationRequiredError } from '@/features/auth/errors';
import { hasPermission } from '@/features/auth/permissions';
import {
  requirePermission,
  requireRecentPassword,
  requireUser,
} from '@/features/auth/request-user';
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
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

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
    const user = await requireUser();

    const { id } = await params;
    const userId = hasPermission(user.role, { order: ['view-all'] })
      ? undefined
      : user.id;
    const order = await returnService.getOrderDetails(
      id,
      getRequestLocale(request),
      userId,
    );

    return NextResponse.json<OrderDetails>(order);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching order:',
      message: 'Failed to fetch order',
      statuses: { 404: [OrderNotFoundError] },
    });
  }
}

/**
 * Update order status
 * @description Update the status of an order (admin and employee only). A cancellation needs a recent password.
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
    const user = await requirePermission({ order: ['update-status'] });

    const { id } = await params;
    const data = await readBody(request, orderStatusUpdateSchema);
    if (data.status === 'CANCELLED') await requireRecentPassword();

    const order = await orderService.updateStatus(id, data, user.id);

    return NextResponse.json<OrderWithItemsAndProducts>(order);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error updating order:',
      message: 'Failed to update order',
      statuses: {
        403: [PasswordConfirmationRequiredError],
        404: [OrderNotFoundError],
        409: [OrderStatusTransitionError, InsufficientStockError],
      },
    });
  }
}
