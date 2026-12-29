import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentRepository } from '@/features/appointments/repository';
import { therapeuticAppointments } from '@/features/appointments/schema';
import { accounts, passkeys, sessions, users } from '@/features/auth/schema';
import { orders } from '@/features/orders/schema';
import { returnRequests } from '@/features/returns/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { userRepository } from './repository';

vi.mock('server-only', () => ({}));

const MONDAY = '2030-01-07';
const now = { currentDate: '2030-01-01', currentHour: 9 };

beforeEach(resetDatabase);

test('two administrators demoting each other at once leave one administrator', async () => {
  const first = await createTestUser('ADMIN');
  const second = await createTestUser('ADMIN');

  const results = await Promise.all([
    userRepository.changeRole({
      adminId: first.id,
      userId: second.id,
      role: 'USER',
      ...now,
    }),
    userRepository.changeRole({
      adminId: second.id,
      userId: first.id,
      role: 'USER',
      ...now,
    }),
  ]);

  expect(results.toSorted()).toEqual(['accepted', 'admin-role-required']);
  const people = await userRepository.findMany();
  expect(people.filter(({ role }) => role === 'ADMIN')).toHaveLength(1);
});

test('somebody who leaves the staff loses the passkeys', async () => {
  const admin = await createTestUser('ADMIN');
  const employee = await createTestUser('EMPLOYEE');
  await db.insert(passkeys).values({
    id: 'passkey-1',
    userId: employee.id,
    publicKey: 'key',
    credentialID: 'credential',
    counter: 0,
    deviceType: 'multiDevice',
    backedUp: true,
  });
  const change = { adminId: admin.id, userId: employee.id, ...now };

  await userRepository.changeRole({ ...change, role: 'THERAPIST' });
  expect(await db.$count(passkeys)).toBe(1);
  await userRepository.changeRole({ ...change, role: 'USER' });
  expect(await db.$count(passkeys)).toBe(0);
});

test('a customer cannot book and change role at the same time', async () => {
  const admin = await createTestUser('ADMIN');
  const therapist = await createTestUser('THERAPIST');
  const customer = await createTestUser('USER');
  await appointmentRepository.replaceSchedule(therapist.id, [
    { dayOfWeek: 1, hour: 10, isAvailable: true },
  ]);

  const [roleChange, booking] = await Promise.all([
    userRepository.changeRole({
      adminId: admin.id,
      userId: customer.id,
      role: 'EMPLOYEE',
      ...now,
    }),
    appointmentRepository.createBooking({
      therapistId: therapist.id,
      customerId: customer.id,
      appointmentDate: MONDAY,
      dayOfWeek: 1,
      hour: 10,
      priceCents: 1_000,
      ...now,
    }),
  ]);

  expect(roleChange === 'accepted').toBe(booking === undefined);
  expect(await db.$count(therapeuticAppointments)).toBe(booking ? 1 : 0);
});

test('two administrators suspending each other at once leave one active', async () => {
  const first = await createTestUser('ADMIN');
  const second = await createTestUser('ADMIN');

  const results = await Promise.all([
    userRepository.changeSuspension({
      adminId: first.id,
      userId: second.id,
      isSuspended: true,
      ...now,
    }),
    userRepository.changeSuspension({
      adminId: second.id,
      userId: first.id,
      isSuspended: true,
      ...now,
    }),
  ]);

  expect(results.toSorted()).toEqual(['accepted', 'admin-role-required']);
  const people = await userRepository.findMany();
  expect(people.filter(({ banned }) => !banned)).toHaveLength(1);
});

test.each(['customer', 'therapist'] as const)(
  'a %s cannot be suspended while an appointment is booked',
  async (suspendedPerson) => {
    const admin = await createTestUser('ADMIN');
    const therapist = await createTestUser('THERAPIST');
    const customer = await createTestUser('USER');
    await appointmentRepository.replaceSchedule(therapist.id, [
      { dayOfWeek: 1, hour: 10, isAvailable: true },
    ]);
    const suspendedUser = { customer, therapist }[suspendedPerson];

    const [suspension, booking] = await Promise.all([
      userRepository.changeSuspension({
        adminId: admin.id,
        userId: suspendedUser.id,
        isSuspended: true,
        ...now,
      }),
      appointmentRepository.createBooking({
        therapistId: therapist.id,
        customerId: customer.id,
        appointmentDate: MONDAY,
        dayOfWeek: 1,
        hour: 10,
        priceCents: 1_000,
        ...now,
      }),
    ]);

    expect(suspension === 'accepted').toBe(booking === undefined);
    expect(await db.$count(therapeuticAppointments)).toBe(booking ? 1 : 0);
  },
);

test('a suspended therapist is not offered to customers until reactivated', async () => {
  const admin = await createTestUser('ADMIN');
  const therapist = await createTestUser('THERAPIST');
  await appointmentRepository.replaceSchedule(therapist.id, [
    { dayOfWeek: 1, hour: 10, isAvailable: true },
  ]);
  const change = { adminId: admin.id, userId: therapist.id, ...now };

  await userRepository.changeSuspension({ ...change, isSuspended: true });
  expect(await appointmentRepository.findPublicSchedules()).toEqual([]);

  await userRepository.changeSuspension({ ...change, isSuspended: false });
  expect(await appointmentRepository.findPublicSchedules()).toHaveLength(1);
});

describe('deleteAccount', () => {
  const createCustomer = async () => {
    const customer = await createTestUser('USER');
    const now = new Date();
    await db.insert(accounts).values({
      id: customer.id,
      accountId: customer.id,
      providerId: 'credential',
      userId: customer.id,
      password: 'hash',
      updatedAt: now,
    });
    await db.insert(sessions).values({
      id: customer.id,
      token: customer.id,
      userId: customer.id,
      expiresAt: new Date(now.getTime() + 60_000),
      updatedAt: now,
    });
    return customer;
  };

  const createOrder = async (
    userId: string,
    status: 'PENDING' | 'PAID' | 'SHIPPED' | 'CANCELLED',
  ) => {
    const [order] = await db
      .insert(orders)
      .values({
        userId,
        status,
        totalCents: 1_000,
        customerName: 'Test Person',
        customerEmail: 'customer@example.com',
      })
      .returning();
    return order;
  };

  const createAppointment = async (
    customerId: string,
    appointmentDate: string,
  ) => {
    const therapist = await createTestUser('THERAPIST');
    await db.insert(therapeuticAppointments).values({
      therapistId: therapist.id,
      customerId,
      appointmentDate,
      hour: 10,
    });
  };

  const deleteAccount = (userId: string) =>
    userRepository.deleteAccount({ userId, ...now });

  test('removes a customer without history', async () => {
    const customer = await createCustomer();
    const other = await createCustomer();

    expect(await deleteAccount(customer.id)).toBe('deleted');

    expect(await userRepository.findById(customer.id)).toBeUndefined();
    expect(await userRepository.findById(other.id)).toEqual(other);
    expect(await db.$count(accounts)).toBe(1);
    expect(await db.$count(sessions)).toBe(1);
  });

  test('keeps the orders and past appointments without the person', async () => {
    const customer = await createCustomer();
    const order = await createOrder(customer.id, 'SHIPPED');
    await createAppointment(customer.id, '2029-12-03');

    expect(await deleteAccount(customer.id)).toBe('deleted');

    expect(await userRepository.findById(customer.id)).toMatchObject({
      name: 'Deleted account',
      email: `deleted-${customer.id}@deleted.invalid`,
      emailVerified: false,
      banned: true,
    });
    expect(await userRepository.findByEmail(customer.email)).toBeUndefined();
    expect(await db.$count(accounts)).toBe(0);
    expect(await db.$count(sessions)).toBe(0);
    expect(
      await db.select().from(orders).where(eq(orders.id, order.id)),
    ).toEqual([order]);
    expect(await db.$count(therapeuticAppointments)).toBe(1);
  });

  test.each(['PENDING', 'PAID'] as const)(
    'waits for an order that is %s',
    async (status) => {
      const customer = await createCustomer();
      await createOrder(customer.id, status);

      expect(await deleteAccount(customer.id)).toBe('open-orders');
      expect(await userRepository.findById(customer.id)).toEqual(customer);
      expect(await db.$count(sessions)).toBe(1);
    },
  );

  test('waits for a return that nobody answered', async () => {
    const customer = await createCustomer();
    const { id } = await createOrder(customer.id, 'SHIPPED');
    await db.insert(returnRequests).values({
      latestForOrderId: id,
      requesterId: customer.id,
      reason: 'Damaged',
    });

    expect(await deleteAccount(customer.id)).toBe('open-orders');
  });

  test('waits for an upcoming appointment', async () => {
    const customer = await createCustomer();
    await createAppointment(customer.id, MONDAY);

    expect(await deleteAccount(customer.id)).toBe('upcoming-appointments');
    expect(await userRepository.findById(customer.id)).toEqual(customer);
  });

  test.each(['EMPLOYEE', 'THERAPIST', 'ADMIN'] as const)(
    'does not delete a member of the staff (%s)',
    async (role) => {
      const member = await createTestUser(role);

      expect(await deleteAccount(member.id)).toBe('staff-account');
      expect(await userRepository.findById(member.id)).toEqual(member);
    },
  );

  test('a customer cannot book while the account is deleted', async () => {
    const therapist = await createTestUser('THERAPIST');
    const customer = await createCustomer();
    await appointmentRepository.replaceSchedule(therapist.id, [
      { dayOfWeek: 1, hour: 10, isAvailable: true },
    ]);

    const [deletion, booking] = await Promise.all([
      deleteAccount(customer.id),
      appointmentRepository
        .createBooking({
          therapistId: therapist.id,
          customerId: customer.id,
          appointmentDate: MONDAY,
          dayOfWeek: 1,
          hour: 10,
          priceCents: 1_000,
          ...now,
        })
        .catch(() => undefined),
    ]);

    expect(deletion === 'deleted').toBe(booking === undefined);
    expect(await db.$count(users, eq(users.id, customer.id))).toBe(
      booking ? 1 : 0,
    );
  });
});
