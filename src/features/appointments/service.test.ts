import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  AppointmentEmail,
  getAppointmentEmailSubject,
} from '@/components/email-templates/appointment-email';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { requestLimitService } from '@/features/request-limits/service';
import { userService } from '@/features/users/service';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
} from '@/lib/calendar';
import { sendEmail } from '@/lib/email';

import {
  AppointmentSlotUnavailableError,
  ScheduleBlockNotAllowedError,
  TooManyAppointmentsError,
} from './errors';
import { appointmentRepository } from './repository';
import { appointmentService } from './service';
import type { AppointmentEmailRecord } from './types';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn() }));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: vi.fn() },
}));
vi.mock('@/features/users/service', () => ({
  userService: { updateLocale: vi.fn() },
}));
vi.mock('@/components/email-templates/appointment-email', () => ({
  AppointmentEmail: vi.fn(),
  getAppointmentEmailSubject: vi.fn(),
}));
vi.mock('./repository', () => ({
  appointmentRepository: {
    countBooked: vi.fn(),
    findBookedSlots: vi.fn(),
    findBlockedSlots: vi.fn(),
    findTherapistAppointmentsForWeek: vi.fn(),
    findUpcomingForCustomer: vi.fn(),
    findEmailRecord: vi.fn(),
    findPendingReminderEmails: vi.fn(),
    createReminderNotification: vi.fn(),
    claimReminderEmail: vi.fn(),
    releaseReminderEmail: vi.fn(),
    findBookingForCustomer: vi.fn(),
    findNotificationsForUser: vi.fn(),
    updateNotificationsAsRead: vi.fn(),
    createBooking: vi.fn(),
    cancelBooking: vi.fn(),
    rescheduleBooking: vi.fn(),
    findPublicSchedules: vi.fn(),
    createScheduleBlocks: vi.fn(),
    deleteScheduleBlocks: vi.fn(),
  },
}));

describe('AppointmentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(appointmentRepository.findPublicSchedules).mockResolvedValue([]);
    vi.mocked(appointmentRepository.findBookedSlots).mockResolvedValue([]);
    vi.mocked(appointmentRepository.findBlockedSlots).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('counts upcoming and current month appointments with Florida dates', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T00:30:00.000Z') });
    vi.mocked(appointmentRepository.countBooked)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(9);

    await expect(appointmentService.getBookedCounts()).resolves.toEqual({
      upcoming: 4,
      currentMonth: 9,
    });
    expect(appointmentRepository.countBooked).toHaveBeenNthCalledWith(1, {
      startDate: '2026-12-31',
    });
    expect(appointmentRepository.countBooked).toHaveBeenNthCalledWith(2, {
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
  });

  test('groups public schedules by therapist', async () => {
    vi.mocked(appointmentRepository.findPublicSchedules).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        dayOfWeek: 1,
        hour: 9,
        isAvailable: true,
      },
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        dayOfWeek: 2,
        hour: 10,
        isAvailable: false,
      },
    ]);

    await expect(appointmentService.getPublicSchedules()).resolves.toEqual([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        slots: [
          { dayOfWeek: 1, hour: 9, isAvailable: true },
          { dayOfWeek: 2, hour: 10, isAvailable: false },
        ],
      },
    ]);
  });

  test('returns the state of every slot of a week without customer information', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-05T15:00:00.000Z'));
    vi.mocked(appointmentRepository.findPublicSchedules).mockResolvedValue(
      [
        { dayOfWeek: 1, hour: 9, isAvailable: true },
        { dayOfWeek: 3, hour: 9, isAvailable: true },
        { dayOfWeek: 3, hour: 10, isAvailable: true },
        { dayOfWeek: 3, hour: 11, isAvailable: true },
        { dayOfWeek: 3, hour: 12, isAvailable: false },
      ].map((slot) => ({
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        ...slot,
      })),
    );
    vi.mocked(appointmentRepository.findBookedSlots).mockResolvedValue([
      { therapistId: 'therapist-1', appointmentDate: '2027-01-06', hour: 10 },
    ]);
    vi.mocked(appointmentRepository.findBlockedSlots).mockResolvedValue([
      { therapistId: 'therapist-1', appointmentDate: '2027-01-04', hour: 9 },
      { therapistId: 'therapist-1', appointmentDate: '2027-01-06', hour: 11 },
    ]);

    await expect(
      appointmentService.getSlotsForWeek('2027-01-04'),
    ).resolves.toEqual([
      {
        therapistId: 'therapist-1',
        appointmentDate: '2027-01-06',
        hour: 9,
        status: 'AVAILABLE',
      },
      {
        therapistId: 'therapist-1',
        appointmentDate: '2027-01-06',
        hour: 10,
        status: 'BOOKED',
      },
      {
        therapistId: 'therapist-1',
        appointmentDate: '2027-01-06',
        hour: 11,
        status: 'BLOCKED',
      },
    ]);
    const week = { startDate: '2027-01-04', endDate: '2027-01-10' };
    expect(appointmentRepository.findBookedSlots).toHaveBeenCalledWith(week);
    expect(appointmentRepository.findBlockedSlots).toHaveBeenCalledWith(week);
  });

  test('offers the free hours of the next four weeks', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T15:00:00.000Z'));
    vi.mocked(appointmentRepository.findPublicSchedules).mockResolvedValue(
      [9, 10, 11].map((hour) => ({
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        dayOfWeek: 1,
        hour,
        isAvailable: true,
      })),
    );
    vi.mocked(appointmentRepository.findBookedSlots).mockResolvedValue([
      { therapistId: 'therapist-1', appointmentDate: '2026-12-14', hour: 9 },
    ]);
    vi.mocked(appointmentRepository.findBlockedSlots).mockResolvedValue([
      { therapistId: 'therapist-1', appointmentDate: '2026-12-14', hour: 11 },
    ]);

    const availableSlots = await appointmentService.getUpcomingAvailability();

    expect(
      availableSlots.map(
        ({ appointmentDate, hour }) => `${appointmentDate} ${hour}`,
      ),
    ).toEqual([
      '2026-12-14 10',
      '2026-12-21 9',
      '2026-12-21 10',
      '2026-12-21 11',
      '2026-12-28 9',
      '2026-12-28 10',
      '2026-12-28 11',
      '2027-01-04 9',
      '2027-01-04 10',
      '2027-01-04 11',
    ]);
    expect(availableSlots[0]).toEqual({
      therapistId: 'therapist-1',
      therapistName: 'Alex',
      appointmentDate: '2026-12-14',
      hour: 10,
    });
  });

  test('returns appointment details scoped to the requested therapist and week', async () => {
    const appointments = [
      {
        appointmentDate: '2027-01-04',
        hour: 9,
        status: 'BOOKED' as const,
        customerName: 'Casey Customer',
        customerEmail: 'casey@example.com',
      },
    ];
    vi.mocked(
      appointmentRepository.findTherapistAppointmentsForWeek,
    ).mockResolvedValue(appointments);

    await expect(
      appointmentService.getTherapistAppointmentsForWeek(
        'therapist-1',
        '2027-01-04',
      ),
    ).resolves.toEqual(appointments);
    expect(
      appointmentRepository.findTherapistAppointmentsForWeek,
    ).toHaveBeenCalledWith({
      therapistId: 'therapist-1',
      weekStart: '2027-01-04',
      weekEnd: '2027-01-10',
    });
  });

  test('returns only upcoming appointments for a customer', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.findUpcomingForCustomer).mockResolvedValue([
      {
        id: 'appointment-1',
        therapistId: 'therapist-1',
        appointmentDate,
        hour: 9,
        status: 'BOOKED',
        therapistName: 'Alex Therapist',
      },
    ]);

    await expect(
      appointmentService.getUpcomingForCustomer('customer-1'),
    ).resolves.toMatchObject([
      { id: 'appointment-1', appointmentDate, hour: 9 },
    ]);
    expect(appointmentRepository.findUpcomingForCustomer).toHaveBeenCalledWith({
      customerId: 'customer-1',
      fromDate: getCurrentDateInFlorida(),
    });
  });

  test('returns appointment notifications with the other participant name', async () => {
    vi.mocked(appointmentRepository.findNotificationsForUser).mockResolvedValue(
      [
        {
          id: 'notification-1',
          event: 'RESCHEDULED',
          appointmentDate: '2027-01-05',
          hour: 10,
          status: 'BOOKED',
          priceCents: 5_000,
          previousAppointmentDate: '2027-01-04',
          previousHour: 9,
          readAt: null,
          createdAt: new Date('2026-12-12T12:00:00.000Z'),
          recipientId: 'therapist-1',
          customerId: 'customer-1',
          therapistId: 'therapist-1',
          customerName: 'Casey Customer',
          therapistName: 'Alex Therapist',
        },
      ],
    );

    await expect(
      appointmentService.getNotificationsForUser('therapist-1'),
    ).resolves.toEqual([
      {
        id: 'notification-1',
        type: 'APPOINTMENT',
        event: 'RESCHEDULED',
        appointmentDate: '2027-01-05',
        hour: 10,
        priceCents: 5_000,
        previousAppointmentDate: '2027-01-04',
        previousHour: 9,
        counterpartyName: 'Casey Customer',
        isUnread: true,
        createdAt: '2026-12-12T12:00:00.000Z',
      },
    ]);
  });

  test.each([
    {
      recipientId: 'customer-1',
      counterpartyName: 'Alex Therapist',
    },
    {
      recipientId: 'therapist-1',
      counterpartyName: 'Casey Customer',
    },
  ])(
    'HU4.8 returns a reschedule notification to $recipientId without exposing the recipient',
    async ({ recipientId, counterpartyName }) => {
      vi.mocked(
        appointmentRepository.findNotificationsForUser,
      ).mockResolvedValue([
        {
          id: 'notification-rescheduled',
          event: 'RESCHEDULED',
          appointmentDate: '2027-01-05',
          hour: 10,
          status: 'BOOKED',
          priceCents: 5_000,
          previousAppointmentDate: '2027-01-04',
          previousHour: 9,
          readAt: null,
          createdAt: new Date('2026-12-12T12:00:00.000Z'),
          recipientId,
          customerId: 'customer-1',
          therapistId: 'therapist-1',
          customerName: 'Casey Customer',
          therapistName: 'Alex Therapist',
        },
      ]);

      await expect(
        appointmentService.getNotificationsForUser(recipientId),
      ).resolves.toEqual([
        {
          id: 'notification-rescheduled',
          type: 'APPOINTMENT',
          event: 'RESCHEDULED',
          appointmentDate: '2027-01-05',
          hour: 10,
          priceCents: 5_000,
          previousAppointmentDate: '2027-01-04',
          previousHour: 9,
          counterpartyName,
          isUnread: true,
          createdAt: '2026-12-12T12:00:00.000Z',
        },
      ]);
    },
  );

  test('does not show the fee on cancelled appointment notifications', async () => {
    vi.mocked(appointmentRepository.findNotificationsForUser).mockResolvedValue(
      [
        {
          id: 'notification-2',
          event: 'CANCELLED',
          appointmentDate: '2027-01-05',
          hour: 10,
          previousAppointmentDate: null,
          previousHour: null,
          readAt: null,
          createdAt: new Date('2026-12-12T12:00:00.000Z'),
          recipientId: 'customer-1',
          status: 'CANCELLED',
          priceCents: 5_000,
          customerId: 'customer-1',
          therapistId: 'therapist-1',
          customerName: 'Casey Customer',
          therapistName: 'Alex Therapist',
        },
      ],
    );

    await expect(
      appointmentService.getNotificationsForUser('customer-1'),
    ).resolves.toMatchObject([{ priceCents: null }]);
  });

  test('cancels the authenticated customer booking and returns its updated state', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.findBookingForCustomer).mockResolvedValue({
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      status: 'BOOKED',
      priceCents: 5_000,
      reminderSentAt: null,
      reminderEmailSentAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(appointmentRepository.cancelBooking).mockResolvedValue({
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      status: 'CANCELLED',
      priceCents: 5_000,
      reminderSentAt: null,
      reminderEmailSentAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      appointmentService.manageCustomerBooking({
        appointmentId: 'appointment-1',
        customerId: 'customer-1',
        change: { action: 'cancel' },
        locale: 'es',
      }),
    ).resolves.toEqual({
      action: 'CANCELLED',
      appointmentId: 'appointment-1',
      appointmentDate,
      hour: 9,
      status: 'CANCELLED',
    });
  });

  test('reschedules a booking to an available future slot', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    const newAppointmentDate = addCalendarDays(appointmentDate, 1);
    vi.mocked(appointmentRepository.findBookingForCustomer).mockResolvedValue({
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      priceCents: 5_000,
      status: 'BOOKED',
      reminderSentAt: null,
      reminderEmailSentAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(appointmentRepository.rescheduleBooking).mockResolvedValue({
      appointment: {
        id: 'appointment-2',
        therapistId: 'therapist-1',
        customerId: 'customer-1',
        appointmentDate: newAppointmentDate,
        hour: 10,
        status: 'BOOKED',
        priceCents: 5_000,
        reminderSentAt: null,
        reminderEmailSentAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      previousAppointmentDate: appointmentDate,
      previousHour: 9,
    });

    await expect(
      appointmentService.manageCustomerBooking({
        appointmentId: 'appointment-1',
        customerId: 'customer-1',
        change: {
          action: 'reschedule',
          appointmentDate: newAppointmentDate,
          hour: 10,
        },
        locale: 'es',
      }),
    ).resolves.toEqual({
      action: 'RESCHEDULED',
      appointmentId: 'appointment-2',
      appointmentDate: newAppointmentDate,
      hour: 10,
      status: 'BOOKED',
      previousAppointmentDate: appointmentDate,
      previousHour: 9,
    });
    expect(appointmentRepository.rescheduleBooking).toHaveBeenCalledWith({
      appointmentId: 'appointment-1',
      customerId: 'customer-1',
      appointmentDate: newAppointmentDate,
      dayOfWeek: 2,
      hour: 10,
    });
  });

  test('books an available future slot without returning customer information', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue({
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      status: 'BOOKED',
      priceCents: 5_000,
      reminderSentAt: null,
      reminderEmailSentAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
        'es',
      ),
    ).resolves.toEqual({
      appointmentDate,
      hour: 9,
      priceCents: 5_000,
      status: 'BOOKED',
    });
    expect(appointmentRepository.createBooking).toHaveBeenCalledWith({
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      dayOfWeek: 1,
      hour: 9,
      priceCents: 5_000,
      currentDate: getCurrentDateInFlorida(),
      currentHour: expect.any(Number),
    });
  });

  test('explains that the customer has too many upcoming appointments', async () => {
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue(
      'too-many-appointments',
    );

    await expect(
      appointmentService.createBooking(
        {
          therapistId: 'therapist-1',
          appointmentDate: addCalendarDays(getCurrentWeekStart(), 7),
          hour: 9,
        },
        'customer-1',
        'es',
      ),
    ).rejects.toBeInstanceOf(TooManyAppointmentsError);
  });

  test('rejects a slot unavailable to the therapist', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue(undefined);

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
        'es',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
  });

  test.each([
    ['Saturday', addCalendarDays(getCurrentWeekStart(), 12)],
    ['Sunday', addCalendarDays(getCurrentWeekStart(), 13)],
    ['a past day', addCalendarDays(getCurrentWeekStart(), -7)],
    ['a day too far ahead', addCalendarDays(getCurrentWeekStart(), 70)],
  ])('rejects appointments on %s', async (_description, appointmentDate) => {
    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
        'es',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
    expect(appointmentRepository.createBooking).not.toHaveBeenCalled();
  });

  test.each([
    ['Saturday', addCalendarDays(getCurrentWeekStart(), 12)],
    ['Sunday', addCalendarDays(getCurrentWeekStart(), 13)],
    ['a past day', addCalendarDays(getCurrentWeekStart(), -7)],
    ['a day too far ahead', addCalendarDays(getCurrentWeekStart(), 70)],
  ])(
    'rejects moving an appointment to %s',
    async (_description, appointmentDate) => {
      vi.mocked(appointmentRepository.findBookingForCustomer).mockResolvedValue(
        {
          id: 'appointment-1',
          therapistId: 'therapist-1',
          customerId: 'customer-1',
          appointmentDate: addCalendarDays(getCurrentWeekStart(), 7),
          hour: 9,
          status: 'BOOKED',
          priceCents: 5_000,
          reminderSentAt: null,
          reminderEmailSentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      );

      await expect(
        appointmentService.manageCustomerBooking({
          appointmentId: 'appointment-1',
          customerId: 'customer-1',
          change: { action: 'reschedule', appointmentDate, hour: 10 },
          locale: 'es',
        }),
      ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
      expect(appointmentRepository.rescheduleBooking).not.toHaveBeenCalled();
    },
  );

  test('blocks free future hours of a working day', async () => {
    const blockDate = addCalendarDays(getCurrentWeekStart(), 8);
    vi.mocked(appointmentRepository.createScheduleBlocks).mockResolvedValue(
      true,
    );

    await appointmentService.updateScheduleBlocks('therapist-1', {
      blockDate,
      hours: [9, 10],
      isBlocked: true,
    });

    expect(appointmentRepository.createScheduleBlocks).toHaveBeenCalledWith({
      therapistId: 'therapist-1',
      blockDate,
      dayOfWeek: 2,
      hours: [9, 10],
    });
    expect(appointmentRepository.deleteScheduleBlocks).not.toHaveBeenCalled();
  });

  test('does not block hours that already have an appointment', async () => {
    vi.mocked(appointmentRepository.createScheduleBlocks).mockResolvedValue(
      false,
    );

    await expect(
      appointmentService.updateScheduleBlocks('therapist-1', {
        blockDate: addCalendarDays(getCurrentWeekStart(), 7),
        hours: [9],
        isBlocked: true,
      }),
    ).rejects.toBeInstanceOf(ScheduleBlockNotAllowedError);
  });

  test.each([
    ['Saturday', addCalendarDays(getCurrentWeekStart(), 12)],
    ['a past day', addCalendarDays(getCurrentWeekStart(), -7)],
  ])('does not block hours on %s', async (_description, blockDate) => {
    await expect(
      appointmentService.updateScheduleBlocks('therapist-1', {
        blockDate,
        hours: [9],
        isBlocked: true,
      }),
    ).rejects.toBeInstanceOf(ScheduleBlockNotAllowedError);
    expect(appointmentRepository.createScheduleBlocks).not.toHaveBeenCalled();
  });

  test('removes blocks without checking the date', async () => {
    const blockDate = addCalendarDays(getCurrentWeekStart(), -7);

    await appointmentService.updateScheduleBlocks('therapist-1', {
      blockDate,
      hours: [9],
      isBlocked: false,
    });

    expect(appointmentRepository.deleteScheduleBlocks).toHaveBeenCalledWith({
      therapistId: 'therapist-1',
      blockDate,
      hours: [9],
    });
  });

  test('rejects a slot taken by a concurrent booking', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue(undefined);

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
        'es',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
  });

  test('marks only the notifications of the recipient as read', async () => {
    await appointmentService.markNotificationsAsRead('therapist-1', {
      notificationIds: ['notification-1'],
    });

    expect(
      appointmentRepository.updateNotificationsAsRead,
    ).toHaveBeenCalledWith({
      recipientId: 'therapist-1',
      notificationIds: ['notification-1'],
    });
  });

  describe('emails', () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    const emailRecord: AppointmentEmailRecord = {
      id: 'appointment-1',
      appointmentDate,
      hour: 9,
      priceCents: 5_000,
      customerName: 'Taylor Customer',
      customerEmail: 'taylor@example.com',
      customerLocale: 'es',
      therapistName: 'Alex Therapist',
      therapistEmail: 'alex@example.com',
      therapistLocale: null,
    };
    const bookedAppointment = {
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      status: 'BOOKED' as const,
      priceCents: 5_000,
      reminderSentAt: null,
      reminderEmailSentAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      vi.mocked(appointmentRepository.findEmailRecord).mockResolvedValue(
        emailRecord,
      );
      vi.mocked(appointmentRepository.claimReminderEmail).mockResolvedValue(
        true,
      );
      vi.mocked(getAppointmentEmailSubject).mockImplementation(
        ({ audience, kind, locale }) =>
          Promise.resolve(`${audience} ${kind} ${locale}`),
      );
      vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });
    });

    test('confirms a booking to both people in their own language', async () => {
      vi.mocked(appointmentRepository.createBooking).mockResolvedValue(
        bookedAppointment,
      );

      await appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
        'es',
      );

      expect(userService.updateLocale).toHaveBeenCalledWith('customer-1', 'es');
      expect(sendEmail).toHaveBeenCalledTimes(2);
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'taylor@example.com',
          subject: 'customer booked es',
          idempotencyKey: 'appointment-booked/customer/appointment-1',
        }),
      );
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'alex@example.com',
          subject: 'therapist booked en',
          idempotencyKey: 'appointment-booked/therapist/appointment-1',
        }),
      );
    });

    test.each([
      { now: '2026-12-13T23:30:00.000Z', reminders: 1 },
      { now: '2026-12-12T23:30:00.000Z', reminders: 0 },
    ])(
      'booking at $now creates $reminders reminders for an appointment on December 14',
      async ({ now, reminders }) => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(now));
        const booking = { appointmentDate: '2026-12-14', hour: 9 };
        vi.mocked(appointmentRepository.createBooking).mockResolvedValue({
          ...bookedAppointment,
          ...booking,
        });
        vi.mocked(appointmentRepository.findEmailRecord).mockResolvedValue({
          ...emailRecord,
          ...booking,
        });

        await appointmentService.createBooking(
          { therapistId: 'therapist-1', ...booking },
          'customer-1',
          'es',
        );

        expect(
          appointmentRepository.createReminderNotification,
        ).toHaveBeenCalledTimes(reminders);
        expect(sendEmail).toHaveBeenCalledTimes(2);
      },
    );

    test('includes the previous time when an appointment is moved', async () => {
      const newAppointmentDate = addCalendarDays(appointmentDate, 1);
      vi.mocked(appointmentRepository.findBookingForCustomer).mockResolvedValue(
        bookedAppointment,
      );
      vi.mocked(appointmentRepository.rescheduleBooking).mockResolvedValue({
        appointment: {
          ...bookedAppointment,
          id: 'appointment-2',
          appointmentDate: newAppointmentDate,
          hour: 10,
        },
        previousAppointmentDate: appointmentDate,
        previousHour: 9,
      });

      await appointmentService.manageCustomerBooking({
        appointmentId: 'appointment-1',
        customerId: 'customer-1',
        change: {
          action: 'reschedule',
          appointmentDate: newAppointmentDate,
          hour: 10,
        },
        locale: 'es',
      });

      expect(appointmentRepository.findEmailRecord).toHaveBeenCalledWith(
        'appointment-2',
      );
      expect(AppointmentEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          audience: 'therapist',
          kind: 'rescheduled',
          previousAppointmentDate: appointmentDate,
          previousHour: 9,
        }),
      );
    });

    test('keeps the appointment when its emails cannot be sent', async () => {
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      vi.mocked(appointmentRepository.createBooking).mockResolvedValue(
        bookedAppointment,
      );
      vi.mocked(sendEmail).mockRejectedValue(new Error('Email down'));

      await expect(
        appointmentService.createBooking(
          { therapistId: 'therapist-1', appointmentDate, hour: 9 },
          'customer-1',
          'es',
        ),
      ).resolves.toMatchObject({ status: 'BOOKED' });
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    test('reminds once the appointments of today and tomorrow that have not passed', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-14T15:00:00.000Z') });
      vi.mocked(
        appointmentRepository.findPendingReminderEmails,
      ).mockResolvedValue([
        { ...emailRecord, id: 'past', appointmentDate: '2026-12-14', hour: 8 },
        {
          ...emailRecord,
          id: 'today',
          appointmentDate: '2026-12-14',
          hour: 15,
        },
        { ...emailRecord, id: 'tomorrow', appointmentDate: '2026-12-15' },
        { ...emailRecord, id: 'taken', appointmentDate: '2026-12-15' },
      ]);
      vi.mocked(appointmentRepository.claimReminderEmail).mockImplementation(
        (appointmentId) => Promise.resolve(appointmentId !== 'taken'),
      );

      await expect(appointmentService.sendDailyReminders()).resolves.toEqual({
        remindersSent: 2,
        remindersFailed: 0,
      });

      expect(
        appointmentRepository.findPendingReminderEmails,
      ).toHaveBeenCalledWith({
        startDate: '2026-12-14',
        endDate: '2026-12-15',
      });
      expect(
        appointmentRepository.createReminderNotification,
      ).toHaveBeenCalledTimes(2);
      expect(
        vi
          .mocked(sendEmail)
          .mock.calls.map(([{ to, subject }]) => [to, subject]),
      ).toEqual([
        ['taylor@example.com', 'customer reminderToday es'],
        ['taylor@example.com', 'customer reminderTomorrow es'],
      ]);
    });

    test('releases a reminder that fails so the next run sends it again', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-14T13:00:00.000Z') });
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      vi.mocked(
        appointmentRepository.findPendingReminderEmails,
      ).mockResolvedValue([
        { ...emailRecord, id: 'failing', appointmentDate: '2026-12-15' },
        { ...emailRecord, id: 'working', appointmentDate: '2026-12-15' },
      ]);
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Email down'));

      await expect(appointmentService.sendDailyReminders()).resolves.toEqual({
        remindersSent: 1,
        remindersFailed: 1,
      });
      expect(
        appointmentRepository.releaseReminderEmail,
      ).toHaveBeenCalledExactlyOnceWith('failing');
      consoleErrorSpy.mockRestore();
    });
  });

  test.each([
    {
      change: 'book',
      request: () =>
        appointmentService.createBooking(
          {
            therapistId: 'therapist-1',
            appointmentDate: '2027-01-04',
            hour: 9,
          },
          'customer-1',
          'en',
        ),
    },
    {
      change: 'cancel',
      request: () =>
        appointmentService.manageCustomerBooking({
          appointmentId: 'appointment-1',
          customerId: 'customer-1',
          change: { action: 'cancel' },
          locale: 'en',
        }),
    },
  ])(
    'a customer over the limit cannot $change an appointment',
    async ({ request }) => {
      vi.mocked(requestLimitService.enforce).mockRejectedValueOnce(
        new TooManyRequestsError(),
      );

      await expect(request()).rejects.toThrow(TooManyRequestsError);
      expect(requestLimitService.enforce).toHaveBeenCalledExactlyOnceWith(
        'appointment-change',
        'customer-1',
      );
      expect(appointmentRepository.createBooking).not.toHaveBeenCalled();
      expect(appointmentRepository.cancelBooking).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );
});
