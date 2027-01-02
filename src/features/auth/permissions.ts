import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements, userAc } from 'better-auth/plugins/admin/access';

import type { UserRole } from './types';

export const userRoles = ['USER', 'EMPLOYEE', 'THERAPIST', 'ADMIN'] as const;

/** The staff has no more access than a customer until this is false. */
export function isTwoStepSetupPending({
  role,
  twoFactorEnabled,
}: {
  role?: string | null;
  twoFactorEnabled?: boolean | null;
}): boolean {
  return Boolean(role) && role !== 'USER' && !twoFactorEnabled;
}

export const accessControl = createAccessControl({
  ...defaultStatements,
  dashboard: ['view'],
  activity: ['view'],
  category: ['manage'],
  product: ['create', 'update', 'change-status', 'delete'],
  order: ['view-all', 'update-status'],
  payment: ['manage-all'],
  returnRequest: ['review'],
  refund: ['manage'],
  schedule: ['manage'],
  appointment: ['book'],
} as const);

export const roles = {
  USER: accessControl.newRole({
    ...userAc.statements,
    appointment: ['book'],
  }),
  EMPLOYEE: accessControl.newRole({
    ...userAc.statements,
    dashboard: ['view'],
    product: ['create', 'update'],
    order: ['view-all', 'update-status'],
    returnRequest: ['review'],
    refund: ['manage'],
  }),
  THERAPIST: accessControl.newRole({
    ...userAc.statements,
    schedule: ['manage'],
  }),
  ADMIN: accessControl.newRole({
    user: ['create', 'update', 'set-email', 'set-role', 'ban', 'delete'],
    session: [],
    dashboard: ['view'],
    activity: ['view'],
    category: ['manage'],
    product: ['create', 'update', 'change-status', 'delete'],
    order: ['view-all', 'update-status'],
    payment: ['manage-all'],
    returnRequest: ['review'],
    refund: ['manage'],
  }),
};

export type Permissions = Parameters<typeof roles.ADMIN.authorize>[0];

export function hasPermission(
  role: UserRole | undefined,
  permissions: Permissions,
): boolean {
  return role !== undefined && roles[role].authorize(permissions).success;
}
