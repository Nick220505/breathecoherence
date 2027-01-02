import 'server-only';

import { and, asc, desc, eq, gt, inArray, isNull, ne, or } from 'drizzle-orm';
import type { Locale } from 'next-intl';

import { therapeuticAppointments } from '@/features/appointments/schema';
import {
  accounts,
  passkeys,
  sessions,
  twoFactors,
  users,
  type User,
} from '@/features/auth/schema';
import { orders } from '@/features/orders/schema';
import { returnRequests } from '@/features/returns/schema';
import { db } from '@/lib/drizzle';

import { getRoleChangeResult } from './role-changes';
import type {
  AccountDeletionResult,
  RoleChange,
  RoleChangeResult,
  SuspensionChange,
  SuspensionChangeResult,
  UpcomingAppointmentsQuery,
  UserFilters,
  UserSummary,
} from './types';

const userSummaryColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  banned: users.banned,
  banReason: users.banReason,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

const isUpcomingAppointmentOf = ({
  userId,
  currentDate,
  currentHour,
}: UpcomingAppointmentsQuery) =>
  and(
    or(
      eq(therapeuticAppointments.customerId, userId),
      eq(therapeuticAppointments.therapistId, userId),
    ),
    eq(therapeuticAppointments.status, 'BOOKED'),
    or(
      gt(therapeuticAppointments.appointmentDate, currentDate),
      and(
        eq(therapeuticAppointments.appointmentDate, currentDate),
        gt(therapeuticAppointments.hour, currentHour),
      ),
    ),
  );

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The row stays for the orders and appointments that point to it. */
const anonymizeUser = async (transaction: Transaction, userId: string) => {
  await transaction.delete(sessions).where(eq(sessions.userId, userId));
  await transaction.delete(accounts).where(eq(accounts.userId, userId));
  await transaction.delete(twoFactors).where(eq(twoFactors.userId, userId));
  await transaction
    .update(users)
    .set({
      name: 'Deleted account',
      email: `deleted-${userId}@deleted.invalid`,
      emailVerified: false,
      image: null,
      locale: null,
      banned: true,
      twoFactorEnabled: false,
    })
    .where(eq(users.id, userId));
};

const lockAdminAndUser = async (
  transaction: Transaction,
  { adminId, userId }: { adminId: string; userId: string },
) => {
  const lockedUsers = await transaction
    .select({ id: users.id, role: users.role, banned: users.banned })
    .from(users)
    .where(inArray(users.id, [adminId, userId]))
    .orderBy(asc(users.id))
    .for('update');
  const admin = lockedUsers.find(({ id }) => id === adminId);
  return {
    adminRole: admin?.banned ? undefined : admin?.role,
    user: lockedUsers.find(({ id }) => id === userId),
  };
};

export const userRepository = {
  findMany({ limit, offset = 0 }: UserFilters = {}): Promise<UserSummary[]> {
    const query = db
      .select(userSummaryColumns)
      .from(users)
      .orderBy(desc(users.createdAt), asc(users.id))
      .offset(offset)
      .$dynamic();

    return limit ? query.limit(limit) : query;
  },

  count(): Promise<number> {
    return db.$count(users);
  },

  async hasOrders(userId: string): Promise<boolean> {
    const orderCount = await db.$count(orders, eq(orders.userId, userId));
    return orderCount > 0;
  },

  async hasUpcomingAppointments(
    query: UpcomingAppointmentsQuery,
  ): Promise<boolean> {
    const upcomingAppointmentCount = await db.$count(
      therapeuticAppointments,
      isUpcomingAppointmentOf(query),
    );
    return upcomingAppointmentCount > 0;
  },

  async hasAppointments(userId: string): Promise<boolean> {
    const appointmentCount = await db.$count(
      therapeuticAppointments,
      or(
        eq(therapeuticAppointments.customerId, userId),
        eq(therapeuticAppointments.therapistId, userId),
      ),
    );
    return appointmentCount > 0;
  },

  async hasReviewedReturns(userId: string): Promise<boolean> {
    const reviewedReturnCount = await db.$count(
      returnRequests,
      eq(returnRequests.reviewedById, userId),
    );
    return reviewedReturnCount > 0;
  },

  async findById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },

  async deleteAccount({
    userId,
    currentDate,
    currentHour,
  }: UpcomingAppointmentsQuery): Promise<AccountDeletionResult> {
    const result = await db.transaction(async (transaction) => {
      const [user] = await transaction
        .select({ role: users.role })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');
      if (!user) return 'deleted';
      if (user.role !== 'USER') return 'staff-account';

      const upcomingAppointmentCount = await transaction.$count(
        therapeuticAppointments,
        isUpcomingAppointmentOf({ userId, currentDate, currentHour }),
      );
      if (upcomingAppointmentCount > 0) return 'upcoming-appointments';

      const openOrderCount = await transaction.$count(
        orders,
        and(
          eq(orders.userId, userId),
          inArray(orders.status, ['PENDING', 'PAID']),
        ),
      );
      const openReturnCount = await transaction.$count(
        returnRequests,
        and(
          eq(returnRequests.requesterId, userId),
          eq(returnRequests.status, 'REQUESTED'),
        ),
      );
      if (openOrderCount + openReturnCount > 0) return 'open-orders';

      const orderCount = await transaction.$count(
        orders,
        eq(orders.userId, userId),
      );
      const reviewedReturnCount = await transaction.$count(
        returnRequests,
        eq(returnRequests.reviewedById, userId),
      );
      const appointmentCount = await transaction.$count(
        therapeuticAppointments,
        or(
          eq(therapeuticAppointments.customerId, userId),
          eq(therapeuticAppointments.therapistId, userId),
        ),
      );
      if (orderCount + reviewedReturnCount + appointmentCount > 0)
        await anonymizeUser(transaction, userId);
      else await transaction.delete(users).where(eq(users.id, userId));
      return 'deleted';
    });
    return result;
  },

  async changeRole({
    userId,
    role,
    adminId,
    currentDate,
    currentHour,
  }: RoleChange): Promise<RoleChangeResult> {
    const result = await db.transaction(async (transaction) => {
      const { adminRole, user } = await lockAdminAndUser(transaction, {
        adminId,
        userId,
      });

      const upcomingAppointmentCount = await transaction.$count(
        therapeuticAppointments,
        isUpcomingAppointmentOf({ userId, currentDate, currentHour }),
      );
      const roleChangeResult = getRoleChangeResult({
        adminRole,
        currentRole: user?.role ?? role,
        newRole: role,
        isOwnRole: userId === adminId,
        hasUpcomingAppointments: upcomingAppointmentCount > 0,
      });
      if (roleChangeResult !== 'accepted') return roleChangeResult;

      await transaction.update(users).set({ role }).where(eq(users.id, userId));
      if (role === 'USER')
        await transaction.delete(passkeys).where(eq(passkeys.userId, userId));
      return roleChangeResult;
    });
    return result;
  },

  async changeSuspension({
    userId,
    adminId,
    isSuspended,
    currentDate,
    currentHour,
  }: SuspensionChange): Promise<SuspensionChangeResult> {
    const result = await db.transaction(async (transaction) => {
      const { adminRole, user } = await lockAdminAndUser(transaction, {
        adminId,
        userId,
      });
      if (adminRole !== 'ADMIN') return 'admin-role-required';
      if (!user || Boolean(user.banned) === isSuspended) return 'unchanged';

      if (isSuspended) {
        const upcomingAppointmentCount = await transaction.$count(
          therapeuticAppointments,
          isUpcomingAppointmentOf({ userId, currentDate, currentHour }),
        );
        if (upcomingAppointmentCount > 0) return 'upcoming-appointments';
      }

      await transaction
        .update(users)
        .set({ banned: isSuspended })
        .where(eq(users.id, userId));
      return 'accepted';
    });
    return result;
  },

  async updateLocale({
    userId,
    locale,
  }: {
    userId: string;
    locale: Locale;
  }): Promise<void> {
    await db
      .update(users)
      .set({ locale })
      .where(
        and(
          eq(users.id, userId),
          or(isNull(users.locale), ne(users.locale, locale)),
        ),
      );
  },

  async deleteUnconfirmed(id: string): Promise<void> {
    await db
      .delete(users)
      .where(and(eq(users.id, id), eq(users.emailVerified, false)));
  },
};
