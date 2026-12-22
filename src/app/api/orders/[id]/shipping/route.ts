import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  OrderAlreadyProcessedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { OrderDelivery } from '@/features/orders/types';
import { checkoutSchema } from '@/features/orders/validators';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get the delivery details of an order
 * @description Retrieve the customer, address, notes and payment method of an order (admin and employee only)
 * @pathParams id
 * @response OrderDelivery
 * @responseDescription Delivery details, null for orders created before they were stored
 * @openapi
 */
export async function GET(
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

    if (session.user.role !== 'ADMIN' && session.user.role !== 'EMPLOYEE') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const { id } = await params;
    const delivery = await orderService.getDelivery(id);

    return NextResponse.json<OrderDelivery>(delivery);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    console.error('Error fetching delivery details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch delivery details' },
      { status: 500 },
    );
  }
}

/**
 * Update the delivery details of an order
 * @description Replace the delivery details of the customer's own card order while its payment is pending
 * @pathParams id
 * @body Checkout
 * @response 204
 * @responseDescription Delivery details updated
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

    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = checkoutSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await orderService.updateCardDelivery(id, session.user.id, data);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof OrderAlreadyProcessedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    console.error('Error updating delivery details:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update delivery details' },
      { status: 500 },
    );
  }
}
