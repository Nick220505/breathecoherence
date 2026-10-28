import { createAccessControl } from 'better-auth/plugins/access';
import {
  adminAc,
  defaultStatements,
  userAc,
} from 'better-auth/plugins/admin/access';

export const userRoles = ['USER', 'EMPLOYEE', 'THERAPIST', 'ADMIN'] as const;

export const accessControl = createAccessControl(defaultStatements);

export const roles = {
  USER: accessControl.newRole(userAc.statements),
  EMPLOYEE: accessControl.newRole(userAc.statements),
  THERAPIST: accessControl.newRole(userAc.statements),
  ADMIN: accessControl.newRole(adminAc.statements),
};
