import { connection, NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import { notificationService } from '@/features/notifications/service';
import type { Notification } from '@/features/notifications/types';
import { getRequestLocale } from '@/lib/locale';
import { toErrorResponse } from '@/lib/route-errors';

/**
 * Get notifications
 * @description Get the recent orders of a customer, or the pending requests, payments without stock and low stock alerts for the staff. Accepts an optional `locale` query parameter (`en` or `es`) for the names of the products.
 * @response Notification[]
 * @openapi
 */
export async function GET(request: NextRequest) {
  await connection();

  try {
    const user = await requireUser();

    const notifications = await notificationService.getForUser(
      user.id,
      user.role,
      getRequestLocale(request),
    );

    return NextResponse.json<Notification[]>(notifications);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error fetching notifications:',
      message: 'Failed to fetch notifications',
    });
  }
}
