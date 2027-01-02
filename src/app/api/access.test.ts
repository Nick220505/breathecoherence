import { NextRequest } from 'next/server';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { userRoles } from '@/features/auth/permissions';
import type { UserRole } from '@/features/auth/types';

import {
  DELETE as deleteCategory,
  PUT as updateCategory,
} from './categories/[id]/route';
import { POST as createCategory } from './categories/route';
import { PATCH as updateOrder } from './orders/[id]/route';
import {
  DELETE as deleteProduct,
  PATCH as updateProductStatus,
  PUT as updateProduct,
} from './products/[id]/route';
import { POST as createProduct } from './products/route';
import { PATCH as updateRefund } from './refunds/[id]/route';
import { PATCH as decideReturnRequest } from './return-requests/[id]/route';
import { PUT as updateScheduleBlocks } from './therapeutic-appointments/blocks/route';
import { PATCH as updateBooking } from './therapeutic-appointments/bookings/[id]/route';
import { POST as createBooking } from './therapeutic-appointments/bookings/route';
import { PUT as updateSchedule } from './therapeutic-appointments/schedule/route';
import { GET as getTherapistDetails } from './therapeutic-appointments/therapist-details/route';

const { mockGetSession } = vi.hoisted(() => ({ mockGetSession: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: () => Promise.resolve(),
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/categories/service', () => ({ categoryService: {} }));
vi.mock('@/features/orders/service', () => ({ orderService: {} }));
vi.mock('@/features/products/service', () => ({ productService: {} }));
vi.mock('@/features/refunds/service', () => ({ refundService: {} }));
vi.mock('@/lib/error-alerts');

type Handler = (
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

const restrictedHandlers: [string, Handler, UserRole[]][] = [
  ['create a category', createCategory, ['ADMIN']],
  ['edit a category', updateCategory, ['ADMIN']],
  ['delete a category', deleteCategory, ['ADMIN']],
  ['create a product', createProduct, ['EMPLOYEE', 'ADMIN']],
  ['edit a product', updateProduct, ['EMPLOYEE', 'ADMIN']],
  ['activate a product', updateProductStatus, ['ADMIN']],
  ['delete a product', deleteProduct, ['ADMIN']],
  ['change the status of an order', updateOrder, ['EMPLOYEE', 'ADMIN']],
  ['decide a return', decideReturnRequest, ['EMPLOYEE', 'ADMIN']],
  ['finish a refund', updateRefund, ['EMPLOYEE', 'ADMIN']],
  ['change a schedule', updateSchedule, ['THERAPIST']],
  ['block hours', updateScheduleBlocks, ['THERAPIST']],
  ['read the therapist details', getTherapistDetails, ['THERAPIST']],
  ['book an appointment', createBooking, ['USER']],
  ['change a booking', updateBooking, ['USER']],
];

const callAs = async (handler: Handler, role?: UserRole) => {
  mockGetSession.mockResolvedValue(role ? { user: { id: '1', role } } : null);
  const { status } = await handler(
    new NextRequest('http://localhost/api', { method: 'POST', body: '{}' }),
    { params: Promise.resolve({ id: '1' }) },
  );
  return status;
};

describe('who can use each restricted endpoint', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  test.each(restrictedHandlers)('%s', async (_name, handler, allowedRoles) => {
    const acceptedRoles: UserRole[] = [];
    for (const role of userRoles) {
      if ((await callAs(handler, role)) !== 403) acceptedRoles.push(role);
    }

    expect(acceptedRoles).toEqual(allowedRoles);
    expect(await callAs(handler)).toBe(401);
  });
});
