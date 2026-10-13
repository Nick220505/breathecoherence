import { NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import { orderService } from '@/features/orders/service';
import type { Notification } from '@/features/orders/types';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get notifications
 * @description Get recent order notifications or pending return requests for the current role
 * @response Notification[]
 * @openapi
 */
export async function GET() {
  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const notifications = await orderService.getNotifications(
      session.user.id,
      session.user.role,
    );

    return NextResponse.json<Notification[]>(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch notifications' },
      { status: 500 },
    );
  }
}
