import { beforeEach, describe, expect, test, vi } from 'vitest';

import { activityService } from '@/features/activity/service';
import type { User } from '@/features/auth/schema';

import {
  AdminRoleRequiredError,
  OwnAdminRoleError,
  StaffAccountDeletionError,
  UserHasAppointmentHistoryError,
  UserHasOpenOrdersError,
  UserHasOrdersError,
  UserHasReviewedReturnsError,
  UserHasUpcomingAppointmentsError,
} from './errors';
import { userRepository } from './repository';
import { userService } from './service';
import type { UserSummary } from './types';

vi.mock('server-only', () => ({}));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('./repository');

const user: User = {
  id: '1',
  name: 'John Doe',
  email: 'john@example.com',
  emailVerified: false,
  image: null,
  role: 'USER',
  banned: false,
  banReason: null,
  banExpires: null,
  locale: null,
  twoFactorEnabled: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('UserService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(userRepository.hasUpcomingAppointments).mockResolvedValue(false);
    vi.mocked(userRepository.hasAppointments).mockResolvedValue(false);
    vi.mocked(userRepository.hasOrders).mockResolvedValue(false);
    vi.mocked(userRepository.hasReviewedReturns).mockResolvedValue(false);
  });

  describe('getLocale', () => {
    test.each<{ locale: User['locale']; expected: string }>([
      { locale: 'es', expected: 'es' },
      { locale: null, expected: 'en' },
    ])('answers $expected when $locale is stored', async (example) => {
      vi.mocked(userRepository.findById).mockResolvedValue({
        ...user,
        locale: example.locale,
      });

      await expect(userService.getLocale('1')).resolves.toBe(example.expected);
    });
  });

  describe('getAll', () => {
    test('returns user summaries', async () => {
      const mockUsers: UserSummary[] = [
        {
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
          banned: false,
          banReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '2',
          name: 'Jane Doe',
          email: 'jane@example.com',
          role: 'ADMIN',
          banned: false,
          banReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      vi.mocked(userRepository.findMany).mockResolvedValue(mockUsers);

      const result = await userService.getAll();
      expect(result).toEqual(mockUsers);
      expect(userRepository.findMany).toHaveBeenCalledTimes(1);
    });

    test('passes filters to the repository', async () => {
      vi.mocked(userRepository.findMany).mockResolvedValue([]);

      await userService.getAll({ limit: 5 });
      expect(userRepository.findMany).toHaveBeenCalledWith({ limit: 5 });
    });
  });

  test('getPage loads only the users of that page', async () => {
    vi.mocked(userRepository.count).mockResolvedValue(120);
    vi.mocked(userRepository.findMany).mockResolvedValue([]);

    await expect(userService.getPage(3)).resolves.toEqual({
      items: [],
      page: 3,
      pageCount: 3,
    });
    expect(userRepository.findMany).toHaveBeenCalledWith({
      limit: 50,
      offset: 100,
    });
  });

  describe('getCount', () => {
    test('returns user count', async () => {
      vi.mocked(userRepository.count).mockResolvedValue(5);

      const result = await userService.getCount();
      expect(result).toBe(5);
      expect(userRepository.count).toHaveBeenCalledTimes(1);
    });
  });

  describe('isConfirmed', () => {
    test.each<[string, User | undefined, boolean]>([
      ['a confirmed account', { ...user, emailVerified: true }, true],
      ['an unconfirmed account', user, false],
      ['an email without an account', undefined, false],
    ])('answers for %s', async (_account, storedUser, isConfirmed) => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(storedUser);

      expect(await userService.isConfirmed('John@Example.com')).toBe(
        isConfirmed,
      );
      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        'john@example.com',
      );
    });
  });

  describe('changeRole', () => {
    test('changes the role at the current time in Florida', async () => {
      vi.useFakeTimers({ now: new Date('2027-01-06T03:30:00.000Z') });
      vi.mocked(userRepository.changeRole).mockResolvedValue('accepted');

      await userService.changeRole({ userId: '1', role: 'EMPLOYEE' }, 'a');

      expect(userRepository.changeRole).toHaveBeenCalledWith({
        userId: '1',
        role: 'EMPLOYEE',
        adminId: 'a',
        currentDate: '2027-01-05',
        currentHour: 22,
      });
      vi.useRealTimers();
    });

    test('records who changed the role, only when it is another one', async () => {
      vi.mocked(userRepository.changeRole).mockResolvedValue('accepted');
      vi.mocked(userRepository.findById).mockResolvedValue(user);

      await userService.changeRole({ userId: '1', role: 'USER' }, 'a');
      await userService.changeRole({ userId: '1', role: 'EMPLOYEE' }, 'a');

      expect(activityService.record).toHaveBeenCalledExactlyOnceWith({
        action: 'USER_ROLE_CHANGED',
        staffId: 'a',
        entityId: '1',
        entityName: 'John Doe',
        previousValue: 'USER',
        newValue: 'EMPLOYEE',
      });
    });

    test.each([
      ['admin-role-required', AdminRoleRequiredError],
      ['own-admin-role', OwnAdminRoleError],
      ['upcoming-appointments', UserHasUpcomingAppointmentsError],
    ] as const)('reports %s', async (result, error) => {
      vi.mocked(userRepository.changeRole).mockResolvedValue(result);

      await expect(
        userService.changeRole({ userId: '1', role: 'EMPLOYEE' }, 'a'),
      ).rejects.toThrow(error);
      expect(activityService.record).not.toHaveBeenCalled();
    });
  });

  describe('deleteOwnAccount', () => {
    test('accepts a deleted account', async () => {
      vi.mocked(userRepository.deleteAccount).mockResolvedValue('deleted');

      await expect(userService.deleteOwnAccount('1')).resolves.toBeUndefined();
    });

    test.each([
      ['staff-account', StaffAccountDeletionError],
      ['open-orders', UserHasOpenOrdersError],
      ['upcoming-appointments', UserHasUpcomingAppointmentsError],
    ] as const)('reports %s', async (result, error) => {
      vi.mocked(userRepository.deleteAccount).mockResolvedValue(result);

      await expect(userService.deleteOwnAccount('1')).rejects.toThrow(error);
    });
  });

  describe('changeSuspension', () => {
    test.each([
      { isSuspended: true, action: 'USER_SUSPENDED' },
      { isSuspended: false, action: 'USER_REACTIVATED' },
    ])('records $action', async ({ isSuspended, action }) => {
      vi.mocked(userRepository.changeSuspension).mockResolvedValue('accepted');
      vi.mocked(userRepository.findById).mockResolvedValue({
        ...user,
        role: 'EMPLOYEE',
      });

      await userService.changeSuspension('1', isSuspended, 'a');

      expect(activityService.record).toHaveBeenCalledExactlyOnceWith({
        action,
        staffId: 'a',
        entityId: '1',
        entityName: 'John Doe',
      });
    });

    test('records nothing when the account was already like that', async () => {
      vi.mocked(userRepository.changeSuspension).mockResolvedValue('unchanged');

      await userService.changeSuspension('1', true, 'a');

      expect(activityService.record).not.toHaveBeenCalled();
    });

    test.each([
      ['admin-role-required', AdminRoleRequiredError],
      ['upcoming-appointments', UserHasUpcomingAppointmentsError],
    ] as const)('reports %s', async (result, error) => {
      vi.mocked(userRepository.changeSuspension).mockResolvedValue(result);

      await expect(
        userService.changeSuspension('1', true, 'a'),
      ).rejects.toThrow(error);
      expect(activityService.record).not.toHaveBeenCalled();
    });
  });

  describe('checkDeletion', () => {
    test('accepts a user without history', async () => {
      await expect(userService.checkDeletion('1')).resolves.toBeUndefined();
    });

    test('rejects a user with upcoming appointments', async () => {
      vi.mocked(userRepository.hasUpcomingAppointments).mockResolvedValue(true);
      vi.mocked(userRepository.hasAppointments).mockResolvedValue(true);

      await expect(userService.checkDeletion('1')).rejects.toThrow(
        UserHasUpcomingAppointmentsError,
      );
    });

    test.each([
      ['hasAppointments', UserHasAppointmentHistoryError],
      ['hasOrders', UserHasOrdersError],
      ['hasReviewedReturns', UserHasReviewedReturnsError],
    ] as const)('rejects a user when %s is true', async (guard, error) => {
      vi.mocked(userRepository[guard]).mockResolvedValue(true);

      await expect(userService.checkDeletion('1')).rejects.toThrow(error);
    });
  });

  describe('deleteUnconfirmed', () => {
    test('deletes the unconfirmed account of an email', async () => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue(user);

      await userService.deleteUnconfirmed('John@Example.com');

      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        'john@example.com',
      );
      expect(userRepository.deleteUnconfirmed).toHaveBeenCalledWith('1');
    });

    test.each<[string, Partial<User>]>([
      ['confirmed', { emailVerified: true }],
      ['suspended', { banned: true }],
      ['staff', { role: 'THERAPIST' }],
    ])('keeps a %s account', async (_state, changes) => {
      vi.mocked(userRepository.findByEmail).mockResolvedValue({
        ...user,
        ...changes,
      });

      await userService.deleteUnconfirmed(user.email);

      expect(userRepository.deleteUnconfirmed).not.toHaveBeenCalled();
    });

    test.each(['hasAppointments', 'hasOrders', 'hasReviewedReturns'] as const)(
      'keeps an account when %s is true',
      async (guard) => {
        vi.mocked(userRepository.findByEmail).mockResolvedValue(user);
        vi.mocked(userRepository[guard]).mockResolvedValue(true);

        await userService.deleteUnconfirmed(user.email);

        expect(userRepository.deleteUnconfirmed).not.toHaveBeenCalled();
      },
    );
  });
});
