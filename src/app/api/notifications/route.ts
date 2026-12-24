import { connection, NextRequest, NextResponse } from 'next/server';

import { authService } from '@/features/auth/service';
import { notificationService } from '@/features/notifications/service';
import type { Notification } from '@/features/notifications/types';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

/**
 * Get notifications
 * @description Get the recent orders of a customer, or the pending requests, payments without stock and low stock alerts for the staff. Accepts an optional `locale` query parameter (`en` or `es`) for the names of the products.
 * @response Notification[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const notifications = await notificationService.getForUser(
      session.user.id,
      session.user.role,
      getRequestLocale(request),
    );

    return NextResponse.json<Notification[]>(notifications);
  } catch (error) {
    reportError('Error fetching notifications:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch notifications' },
      { status: 500 },
    );
  }
}
