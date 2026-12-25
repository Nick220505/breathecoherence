import { beforeEach, expect, test, vi } from 'vitest';

import { appointmentRepository } from '@/features/appointments/repository';
import { therapeuticAppointments } from '@/features/appointments/schema';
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
