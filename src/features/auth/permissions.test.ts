import { describe, expect, test } from 'vitest';

import { accessControl, hasPermission, roles, userRoles } from './permissions';

describe('permissions', () => {
  test('only these roles can do each thing', () => {
    const access = Object.fromEntries(
      Object.entries(accessControl.statements).flatMap(([resource, actions]) =>
        actions.map((action) => [
          `${resource}:${action}`,
          userRoles.filter(
            (role) => roles[role].authorize({ [resource]: [action] }).success,
          ),
        ]),
      ),
    );

    expect(access).toEqual({
      'user:create': ['ADMIN'],
      'user:list': [],
      'user:set-role': ['ADMIN'],
      'user:ban': ['ADMIN'],
      'user:impersonate': [],
      'user:impersonate-admins': [],
      'user:delete': ['ADMIN'],
      'user:set-password': [],
      'user:set-email': ['ADMIN'],
      'user:set-phone': [],
      'user:get': [],
      'user:update': ['ADMIN'],
      'session:list': [],
      'session:revoke': [],
      'session:delete': [],
      'dashboard:view': ['EMPLOYEE', 'ADMIN'],
      'activity:view': ['ADMIN'],
      'category:manage': ['ADMIN'],
      'product:create': ['EMPLOYEE', 'ADMIN'],
      'product:update': ['EMPLOYEE', 'ADMIN'],
      'product:change-status': ['ADMIN'],
      'product:delete': ['ADMIN'],
      'order:view-all': ['EMPLOYEE', 'ADMIN'],
      'order:update-status': ['EMPLOYEE', 'ADMIN'],
      'payment:manage-all': ['ADMIN'],
      'returnRequest:review': ['EMPLOYEE', 'ADMIN'],
      'refund:manage': ['EMPLOYEE', 'ADMIN'],
      'schedule:manage': ['THERAPIST'],
      'appointment:book': ['USER'],
    });
  });

  test('asks for every permission at once', () => {
    expect(hasPermission('EMPLOYEE', { product: ['create', 'update'] })).toBe(
      true,
    );
    expect(hasPermission('EMPLOYEE', { product: ['update', 'delete'] })).toBe(
      false,
    );
    expect(
      hasPermission('EMPLOYEE', {
        order: ['view-all'],
        activity: ['view'],
      }),
    ).toBe(false);
  });

  test('a visitor without a session has no permission', () => {
    expect(hasPermission(undefined, { appointment: ['book'] })).toBe(false);
  });
});
