import { RequestError } from '@/lib/route-errors';

import { PasswordConfirmationRequiredError } from './errors';
import { hasPermission, type Permissions } from './permissions';
import { authService } from './service';
import { isPasswordConfirmationPending } from './session-rules';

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

/** For a change that somebody at an unlocked computer must not make. */
export async function requireRecentPassword(): Promise<void> {
  const session = await authService.getSession();
  if (!session?.user) throw new RequestError('Authentication required', 401);
  if (isPasswordConfirmationPending(session.session))
    throw new PasswordConfirmationRequiredError();
}
