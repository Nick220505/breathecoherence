import { createAccessControl } from 'better-auth/plugins/access';
import {
  adminAc,
  defaultStatements,
  userAc,
} from 'better-auth/plugins/admin/access';

export const userRoles = ['USER', 'EMPLOYEE', 'THERAPIST', 'ADMIN'] as const;

/** An administrator has no more access than a customer until this is false. */
export function isTwoStepSetupPending({
  role,
  twoFactorEnabled,
}: {
  role?: string | null;
  twoFactorEnabled?: boolean | null;
}): boolean {
  return role === 'ADMIN' && !twoFactorEnabled;
}

export const accessControl = createAccessControl(defaultStatements);

export const roles = {
  USER: accessControl.newRole(userAc.statements),
  EMPLOYEE: accessControl.newRole(userAc.statements),
  THERAPIST: accessControl.newRole(userAc.statements),
  ADMIN: accessControl.newRole(adminAc.statements),
};
