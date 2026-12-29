import { RequestError } from '@/lib/route-errors';

import { hasPermission, type Permissions } from './permissions';
import { authService } from './service';

type RequestUser = NonNullable<
  Awaited<ReturnType<typeof authService.getSession>>
>['user'];

export async function requireUser(): Promise<RequestUser> {
  const session = await authService.getSession();
  if (!session?.user) throw new RequestError('Authentication required', 401);
  return session.user;
}

export async function requirePermission(
  permissions: Permissions,
  message = 'Insufficient permissions',
): Promise<RequestUser> {
  const user = await requireUser();
  if (!hasPermission(user.role, permissions))
    throw new RequestError(message, 403);
  return user;
}
