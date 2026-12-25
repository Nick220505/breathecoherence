import 'server-only';

import { and, asc, desc, eq, gt, inArray, isNull, ne, or } from 'drizzle-orm';
import type { Locale } from 'next-intl';

import { therapeuticAppointments } from '@/features/appointments/schema';
import { users, type User } from '@/features/auth/schema';
import { orders, returnRequests } from '@/features/orders/schema';
import { db } from '@/lib/drizzle';

import { getRoleChangeResult } from './role-changes';
import type {
  RoleChange,
  RoleChangeResult,
  UpcomingAppointmentsQuery,
  UserFilters,
  UserSummary,
} from './types';

const userSummaryColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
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

  async changeRole({
    userId,
    role,
    adminId,
    currentDate,
    currentHour,
  }: RoleChange): Promise<RoleChangeResult> {
    const result = await db.transaction(async (transaction) => {
      const lockedUsers = await transaction
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(inArray(users.id, [adminId, userId]))
        .orderBy(asc(users.id))
        .for('update');
      const admin = lockedUsers.find(({ id }) => id === adminId);
      const user = lockedUsers.find(({ id }) => id === userId);

      const upcomingAppointmentCount = await transaction.$count(
        therapeuticAppointments,
        isUpcomingAppointmentOf({ userId, currentDate, currentHour }),
      );
      const roleChangeResult = getRoleChangeResult({
        adminRole: admin?.role,
        currentRole: user?.role ?? role,
        newRole: role,
        isOwnRole: userId === adminId,
        hasUpcomingAppointments: upcomingAppointmentCount > 0,
      });
      if (roleChangeResult !== 'accepted') return roleChangeResult;

      await transaction.update(users).set({ role }).where(eq(users.id, userId));
      return roleChangeResult;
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
