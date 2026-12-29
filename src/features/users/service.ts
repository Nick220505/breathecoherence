import 'server-only';

import type { Locale } from 'next-intl';

import { activityService } from '@/features/activity/service';
import {
  getCurrentDateInFlorida,
  getCurrentHourInFlorida,
} from '@/features/appointments/dates';
import { resolveLocale } from '@/lib/locale';
import { getPageRange, type Page } from '@/lib/pagination';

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
import type { UserFilters, UserSummary } from './types';
import type { SetUserRole } from './validators';

export const userService = {
  async getAll(filters?: UserFilters): Promise<UserSummary[]> {
    const users = await userRepository.findMany(filters);
    return users;
  },

  async getPage(requestedPage: number): Promise<Page<UserSummary>> {
    const userCount = await userRepository.count();
    const { page, pageCount, limit, offset } = getPageRange(
      userCount,
      requestedPage,
    );
    const items = await userRepository.findMany({ limit, offset });
    return { items, page, pageCount };
  },

  async getCount(): Promise<number> {
    const userCount = await userRepository.count();
    return userCount;
  },

  async getLocale(userId: string): Promise<Locale> {
    const user = await userRepository.findById(userId);
    return resolveLocale(user?.locale);
  },

  async isConfirmed(email: string): Promise<boolean> {
    const user = await userRepository.findByEmail(email.toLowerCase());
    return user?.emailVerified ?? false;
  },

  async checkDeletion(userId: string): Promise<void> {
    const [isStillAttending, hasAppointments, hasOrders, hasReviewedReturns] =
      await Promise.all([
        userRepository.hasUpcomingAppointments({
          userId,
          currentDate: getCurrentDateInFlorida(),
          currentHour: getCurrentHourInFlorida(),
        }),
        userRepository.hasAppointments(userId),
        userRepository.hasOrders(userId),
        userRepository.hasReviewedReturns(userId),
      ]);

    if (isStillAttending) throw new UserHasUpcomingAppointmentsError();
    if (hasAppointments) throw new UserHasAppointmentHistoryError();
    if (hasOrders) throw new UserHasOrdersError();
    if (hasReviewedReturns) throw new UserHasReviewedReturnsError();
  },

  async deleteOwnAccount(userId: string): Promise<void> {
    const result = await userRepository.deleteAccount({
      userId,
      currentDate: getCurrentDateInFlorida(),
      currentHour: getCurrentHourInFlorida(),
    });

    if (result === 'staff-account') throw new StaffAccountDeletionError();
    if (result === 'open-orders') throw new UserHasOpenOrdersError();
    if (result === 'upcoming-appointments') {
      throw new UserHasUpcomingAppointmentsError();
    }
  },

  async changeRole(
    { userId, role }: SetUserRole,
    adminId: string,
  ): Promise<void> {
    const user = await userRepository.findById(userId);
    const result = await userRepository.changeRole({
      userId,
      role,
      adminId,
      currentDate: getCurrentDateInFlorida(),
      currentHour: getCurrentHourInFlorida(),
    });

    if (result === 'admin-role-required') throw new AdminRoleRequiredError();
    if (result === 'own-admin-role') throw new OwnAdminRoleError();
    if (result === 'upcoming-appointments') {
      throw new UserHasUpcomingAppointmentsError();
    }

    if (user && user.role !== role) {
      await activityService.record({
        action: 'USER_ROLE_CHANGED',
        staffId: adminId,
        entityId: userId,
        entityName: user.name,
        previousValue: user.role,
        newValue: role,
      });
    }
  },

  async changeSuspension(
    userId: string,
    isSuspended: boolean,
    adminId: string,
  ): Promise<void> {
    const result = await userRepository.changeSuspension({
      userId,
      isSuspended,
      adminId,
      currentDate: getCurrentDateInFlorida(),
      currentHour: getCurrentHourInFlorida(),
    });

    if (result === 'admin-role-required') throw new AdminRoleRequiredError();
    if (result === 'upcoming-appointments') {
      throw new UserHasUpcomingAppointmentsError();
    }

    if (result === 'accepted') {
      const user = await userRepository.findById(userId);
      await activityService.record({
        action: isSuspended ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
        staffId: adminId,
        entityId: userId,
        entityName: user?.role === 'USER' ? undefined : user?.name,
      });
    }
  },

  async updateLocale(userId: string, locale: Locale): Promise<void> {
    await userRepository.updateLocale({ userId, locale });
  },

  async deleteUnconfirmed(email: string): Promise<void> {
    const user = await userRepository.findByEmail(email.toLowerCase());
    if (!user || user.emailVerified || user.banned || user.role !== 'USER') {
      return;
    }

    const [hasAppointments, hasOrders, hasReviewedReturns] = await Promise.all([
      userRepository.hasAppointments(user.id),
      userRepository.hasOrders(user.id),
      userRepository.hasReviewedReturns(user.id),
    ]);
    if (hasAppointments || hasOrders || hasReviewedReturns) return;

    await userRepository.deleteUnconfirmed(user.id);
  },
};
