import { beforeEach, expect, test, vi } from 'vitest';

import { appointmentRepository } from '@/features/appointments/repository';
import { therapeuticAppointments } from '@/features/appointments/schema';
import { passkeys } from '@/features/auth/schema';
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
