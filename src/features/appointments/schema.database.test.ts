import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { users } from '@/features/auth/schema';
import { db } from '@/lib/drizzle';
import { createTestUser, resetDatabase } from '@/test/database/test-data';

import { APPOINTMENT_PRICE_CENTS } from './constants';
import {
  appointmentNotifications,
  therapeuticAppointments,
  therapistScheduleBlocks,
  therapistSchedules,
  type TherapeuticAppointmentInsert,
} from './schema';

vi.mock('server-only', () => ({}));

const MONDAY = '2030-01-07';

let therapistId: string;
let customerId: string;

const createAppointment = async (
  overrides: Partial<TherapeuticAppointmentInsert> = {},
) => {
  const [appointment] = await db
    .insert(therapeuticAppointments)
    .values({
      therapistId,
      customerId,
      appointmentDate: MONDAY,
      hour: 9,
      ...overrides,
    })
    .returning();
  return appointment;
};

const violation = (constraint: string) => ({
  cause: { constraint_name: constraint },
});

beforeEach(async () => {
  await resetDatabase();
  therapistId = (await createTestUser('THERAPIST')).id;
  customerId = (await createTestUser('USER')).id;
});

describe('therapeutic_appointments table', () => {
  test('books at the usual price unless another one is given', async () => {
    expect(await createAppointment()).toMatchObject({
      status: 'BOOKED',
      priceCents: APPOINTMENT_PRICE_CENTS,
      reminderSentAt: null,
    });
    expect(await createAppointment({ hour: 10, priceCents: 0 })).toMatchObject({
      priceCents: 0,
    });
  });

  test('never books the same hour of a therapist twice', async () => {
    await createAppointment();

    await expect(createAppointment()).rejects.toMatchObject(
      violation('therapeutic_appointments_active_slot_idx'),
    );
  });

  test('frees the hour of a cancelled appointment', async () => {
    await createAppointment({ status: 'CANCELLED' });
    await createAppointment({ status: 'CANCELLED' });

    expect(await createAppointment()).toMatchObject({ status: 'BOOKED' });
  });

  test('rejects a negative price', async () => {
    await expect(createAppointment({ priceCents: -1 })).rejects.toMatchObject(
      violation('therapeutic_appointments_price_cents_non_negative'),
    );
  });
});

describe('the schedule of a therapist', () => {
  test('has each hour of the week once, closed until it is published', async () => {
    const mondayAtNine = { therapistId, dayOfWeek: 1, hour: 9 };
    const [slot] = await db
      .insert(therapistSchedules)
      .values(mondayAtNine)
      .returning();
    expect(slot.isAvailable).toBe(false);

    await expect(
      db.insert(therapistSchedules).values(mondayAtNine),
    ).rejects.toMatchObject(
      violation('therapist_schedules_therapist_day_hour_idx'),
    );
  });

  test('blocks each hour of a date once', async () => {
    const block = { therapistId, blockDate: MONDAY, hour: 9 };
    await db.insert(therapistScheduleBlocks).values(block);

    await expect(
      db.insert(therapistScheduleBlocks).values(block),
    ).rejects.toMatchObject(
      violation('therapist_schedule_blocks_therapist_date_hour_idx'),
    );
  });
});

test('deleting a therapist deletes the schedule, appointments and notices', async () => {
  const { id: appointmentId } = await createAppointment();
  await db.insert(appointmentNotifications).values({
    appointmentId,
    recipientId: customerId,
    event: 'BOOKED',
    appointmentDate: MONDAY,
    hour: 9,
  });
  await db
    .insert(therapistSchedules)
    .values({ therapistId, dayOfWeek: 1, hour: 9 });
  await db
    .insert(therapistScheduleBlocks)
    .values({ therapistId, blockDate: MONDAY, hour: 10 });

  await db.delete(users).where(eq(users.id, therapistId));

  for (const table of [
    therapeuticAppointments,
    appointmentNotifications,
    therapistSchedules,
    therapistScheduleBlocks,
  ])
    expect(await db.$count(table)).toBe(0);
});
