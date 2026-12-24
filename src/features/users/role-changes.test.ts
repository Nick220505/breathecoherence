import { describe, expect, test } from 'vitest';

import { userRoles } from '@/features/auth/permissions';

import { getRoleChangeResult } from './role-changes';
import type { RoleChangeState } from './types';

const change: RoleChangeState = {
  adminRole: 'ADMIN',
  currentRole: 'USER',
  newRole: 'EMPLOYEE',
  isOwnRole: false,
  hasUpcomingAppointments: false,
};

describe('getRoleChangeResult', () => {
  test('accepts the change of a person without upcoming appointments', () => {
    expect(getRoleChangeResult(change)).toBe('accepted');
  });

  test.each(['USER', 'EMPLOYEE', 'THERAPIST', undefined] as const)(
    'refuses a change made by someone whose role is now %s',
    (adminRole) => {
      expect(getRoleChangeResult({ ...change, adminRole })).toBe(
        'admin-role-required',
      );
    },
  );

  test('does not let administrators remove their own role', () => {
    const ownChange: RoleChangeState = {
      ...change,
      currentRole: 'ADMIN',
      isOwnRole: true,
    };

    expect(getRoleChangeResult(ownChange)).toBe('own-admin-role');
    expect(getRoleChangeResult({ ...ownChange, newRole: 'ADMIN' })).toBe(
      'accepted',
    );
  });

  test.each(['USER', 'THERAPIST'] as const)(
    'keeps the %s role while there are upcoming appointments',
    (currentRole) => {
      for (const newRole of userRoles) {
        expect(
          getRoleChangeResult({
            ...change,
            currentRole,
            newRole,
            hasUpcomingAppointments: true,
          }),
        ).toBe(newRole === currentRole ? 'accepted' : 'upcoming-appointments');
      }
    },
  );

  test('lets staff who still have an appointment as a customer change role', () => {
    expect(
      getRoleChangeResult({
        ...change,
        currentRole: 'EMPLOYEE',
        newRole: 'USER',
        hasUpcomingAppointments: true,
      }),
    ).toBe('accepted');
  });
});
