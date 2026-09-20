import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { auth } from '@/auth';
import { orderService } from '@/features/orders/service';
import { orderStatusUpdateSchema } from '@/features/orders/validators';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import { OrderNotFoundError } from '@/features/orders/errors';
import type { ErrorResponse } from '@/lib/types';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { id } = await params;
    const order = await orderService.findUniqueWithItems(
      id,
      session.user.role === 'ADMIN' ? undefined : session.user.id,
    );

    return NextResponse.json<OrderWithItemsAndProducts>(order);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error fetching order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch order' },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();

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
    const { success, data, error } = orderStatusUpdateSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    await orderService.updateOrderStatus(id, data.status);
    revalidateTag('orders', 'max');

    const orderDetail = await orderService.findUniqueWithItems(id);

    return NextResponse.json<OrderWithItemsAndProducts>(orderDetail);
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error updating order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update order' },
      { status: 500 },
    );
  }
}
