import { beforeEach, expect, test, vi } from 'vitest';

import type { User } from '@/features/auth/schema';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { MAX_UPCOMING_APPOINTMENTS } from './constants';
import { appointmentRepository } from './repository';

vi.mock('server-only', () => ({}));

const slot = { appointmentDate: '2030-01-07', dayOfWeek: 1, hour: 10 };
const laterSlot = { ...slot, hour: 11 };

let therapist: User;
let customer: User;
let otherCustomer: User;

const book = (customerId: string, requestedSlot = slot) =>
  appointmentRepository.createBooking({
    therapistId: therapist.id,
    customerId,
    priceCents: 1_000,
    currentDate: '2030-01-01',
    currentHour: 9,
    ...requestedSlot,
  });

const bookSuccessfully = async (customerId: string) => {
  const booking = await book(customerId);
  if (!booking || booking === 'too-many-appointments')
    throw new Error('The test appointment was not booked');
  return booking;
};

const countBooked = () =>
  appointmentRepository.countBooked({ startDate: slot.appointmentDate });

beforeEach(async () => {
  await resetDatabase();
  therapist = await createTestUser('THERAPIST');
  customer = await createTestUser('USER');
  otherCustomer = await createTestUser('USER');
  await appointmentRepository.replaceSchedule(
    therapist.id,
    [slot, laterSlot].map(({ dayOfWeek, hour }) => ({
      dayOfWeek,
      hour,
      isAvailable: true,
    })),
  );
});

test('two customers booking the same hour at once get one appointment', async () => {
  const bookings = await Promise.all([
    book(customer.id),
    book(otherCustomer.id),
  ]);

  expect(bookings.filter(Boolean)).toHaveLength(1);
  expect(await countBooked()).toBe(1);
});

test('an hour is either booked or blocked when both happen at once', async () => {
  const [booking, isBlocked] = await Promise.all([
    book(customer.id),
    appointmentRepository.createScheduleBlocks({
      therapistId: therapist.id,
      blockDate: slot.appointmentDate,
      dayOfWeek: slot.dayOfWeek,
      hours: [slot.hour],
    }),
  ]);

  expect(isBlocked).toBe(booking === undefined);
});

test('a cancelled hour can be booked again', async () => {
  const booking = await bookSuccessfully(customer.id);
  await appointmentRepository.cancelBooking({
    appointmentId: booking.id,
    customerId: customer.id,
  });

  expect(await book(otherCustomer.id)).toBeDefined();
  expect(await countBooked()).toBe(1);
});

test('moving to a taken hour keeps the original appointment', async () => {
  const booking = await bookSuccessfully(customer.id);
  await book(otherCustomer.id, laterSlot);

  const move = await appointmentRepository.rescheduleBooking({
    appointmentId: booking.id,
    customerId: customer.id,
    ...laterSlot,
  });

  expect(move).toBeUndefined();
  expect(await countBooked()).toBe(2);
});

test('a reminder claimed twice at once is sent once', async () => {
  const booking = await bookSuccessfully(customer.id);

  const claims = await Promise.all([
    appointmentRepository.claimReminderEmail(booking.id),
    appointmentRepository.claimReminderEmail(booking.id),
  ]);

  expect(claims.toSorted()).toEqual([false, true]);
});

test('a customer cannot pass the limit of upcoming appointments by booking at once', async () => {
  const hours = [7, 8, 9, 10, 11];
  await appointmentRepository.replaceSchedule(
    therapist.id,
    hours.map((hour) => ({ dayOfWeek: 1, hour, isAvailable: true })),
  );

  const bookings = await Promise.all(
    hours.map((hour) => book(customer.id, { ...slot, hour })),
  );

  expect(
    bookings.filter((booking) => booking === 'too-many-appointments'),
  ).toHaveLength(hours.length - MAX_UPCOMING_APPOINTMENTS);
  expect(await countBooked()).toBe(MAX_UPCOMING_APPOINTMENTS);
});

test('past appointments do not count toward the limit', async () => {
  const hours = [7, 8, 9, 10];
  await appointmentRepository.replaceSchedule(
    therapist.id,
    hours.map((hour) => ({ dayOfWeek: 1, hour, isAvailable: true })),
  );
  for (const hour of hours.slice(0, MAX_UPCOMING_APPOINTMENTS))
    await book(customer.id, { ...slot, hour });

  const booking = await appointmentRepository.createBooking({
    ...slot,
    therapistId: therapist.id,
    customerId: customer.id,
    priceCents: 1_000,
    currentDate: slot.appointmentDate,
    currentHour: 7,
  });

  expect(booking).toMatchObject({ hour: slot.hour });
});
