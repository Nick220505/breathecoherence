import { describe, expect, test } from 'vitest';

import {
  appointmentWeekQuerySchema,
  customerAppointmentChangeSchema,
  createAppointmentSchema,
  updateScheduleSchema,
} from './validators';

const validSlots = Array.from({ length: 60 }, (_, index) => ({
  dayOfWeek: (index % 6) + 1,
  hour: 7 + Math.floor(index / 6),
  isAvailable: index % 2 === 0,
}));

describe('Appointment validators', () => {
  test('accepts a complete Monday-to-Saturday schedule', () => {
    const result = updateScheduleSchema.safeParse({ slots: validSlots });

    expect(result.success).toBe(true);
  });

  test('rejects schedules with an invalid day or hour', () => {
    const result = updateScheduleSchema.safeParse({
      slots: validSlots.map((slot, index) =>
        index === 0 ? { ...slot, dayOfWeek: 0 } : slot,
      ),
    });

    expect(result.success).toBe(false);
  });

  test('requires exactly sixty one-hour slots', () => {
    const result = updateScheduleSchema.safeParse({
      slots: validSlots.slice(0, 59),
    });

    expect(result.success).toBe(false);
  });

  test('accepts a customer booking request with a calendar date and valid hour', () => {
    const result = createAppointmentSchema.safeParse({
      therapistId: 'therapist-1',
      appointmentDate: '2027-01-04',
      hour: 9,
    });

    expect(result.success).toBe(true);
  });

  test('rejects invalid booking dates and hours', () => {
    const result = createAppointmentSchema.safeParse({
      therapistId: 'therapist-1',
      appointmentDate: '2027-02-30',
      hour: 17,
    });

    expect(result.success).toBe(false);
  });

  test.each([6, 17])(
    'HU4.5 rejects appointment requests outside therapist hours at %i:00',
    (hour) => {
      expect(
        createAppointmentSchema.safeParse({
          therapistId: 'therapist-1',
          appointmentDate: '2027-01-04',
          hour,
        }).success,
      ).toBe(false);
      expect(
        customerAppointmentChangeSchema.safeParse({
          action: 'reschedule',
          appointmentDate: '2027-01-05',
          hour,
        }).success,
      ).toBe(false);
    },
  );

  test('accepts a valid week query date', () => {
    const result = appointmentWeekQuerySchema.safeParse({
      weekStart: '2027-01-04',
    });

    expect(result.success).toBe(true);
  });

  test('accepts a cancellation request and a valid rescheduling request', () => {
    expect(
      customerAppointmentChangeSchema.safeParse({ action: 'cancel' }).success,
    ).toBe(true);
    expect(
      customerAppointmentChangeSchema.safeParse({
        action: 'reschedule',
        appointmentDate: '2027-01-05',
        hour: 10,
      }).success,
    ).toBe(true);
  });

  test('rejects invalid rescheduling dates and hours', () => {
    const result = customerAppointmentChangeSchema.safeParse({
      action: 'reschedule',
      appointmentDate: '2027-02-30',
      hour: 17,
    });

    expect(result.success).toBe(false);
  });
});
