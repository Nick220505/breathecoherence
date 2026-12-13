import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
} from './dates';
import { AppointmentSlotUnavailableError } from './errors';
import { appointmentRepository } from './repository';
import { appointmentService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  appointmentRepository: {
    findSchedule: vi.fn(),
    findBookedSlotsForWeek: vi.fn(),
    findTherapistAppointmentsForWeek: vi.fn(),
    findUpcomingForCustomer: vi.fn(),
    findAppointmentsForReminder: vi.fn(),
    createReminderNotification: vi.fn(),
    findBookingForCustomer: vi.fn(),
    findNotificationsForUser: vi.fn(),
    createBooking: vi.fn(),
    cancelBooking: vi.fn(),
    rescheduleBooking: vi.fn(),
    findPublicSchedules: vi.fn(),
  },
}));

describe('AppointmentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('returns only the schedule fields for a therapist', async () => {
    vi.mocked(appointmentRepository.findSchedule).mockResolvedValue([
      {
        id: 'slot-1',
        therapistId: 'therapist-1',
        dayOfWeek: 1,
        hour: 9,
        isAvailable: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    await expect(
      appointmentService.getSchedule('therapist-1'),
    ).resolves.toEqual([{ dayOfWeek: 1, hour: 9, isAvailable: true }]);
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

  test('returns only occupied slot information for a week', async () => {
    const bookedSlots = [
      {
        therapistId: 'therapist-1',
        appointmentDate: '2027-01-04',
        hour: 9,
      },
    ];
    vi.mocked(appointmentRepository.findBookedSlotsForWeek).mockResolvedValue(
      bookedSlots,
    );

    await expect(
      appointmentService.getBookedSlotsForWeek('2027-01-04'),
    ).resolves.toEqual(bookedSlots);
    expect(appointmentRepository.findBookedSlotsForWeek).toHaveBeenCalledWith({
      weekStart: '2027-01-04',
      weekEnd: '2027-01-09',
    });
  });

  test('returns only future available slots that are not booked', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T15:00:00.000Z'));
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
        dayOfWeek: 1,
        hour: 10,
        isAvailable: true,
      },
    ]);
    vi.mocked(appointmentRepository.findBookedSlotsForWeek).mockImplementation(
      async ({ weekStart }) =>
        weekStart === '2026-12-14'
          ? [
              {
                therapistId: 'therapist-1',
                appointmentDate: '2026-12-14',
                hour: 9,
              },
            ]
          : [],
    );

    const availableSlots = await appointmentService.getUpcomingAvailability();

    expect(availableSlots).toContainEqual({
      therapistId: 'therapist-1',
      therapistName: 'Alex',
      appointmentDate: '2026-12-14',
      hour: 10,
    });
    expect(availableSlots).not.toContainEqual(
      expect.objectContaining({ appointmentDate: '2026-12-14', hour: 9 }),
    );
    expect(availableSlots).not.toContainEqual(
      expect.objectContaining({ appointmentDate: '2027-01-11' }),
    );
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
      weekEnd: '2027-01-09',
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

  test('creates one reminder notification per eligible appointment for tomorrow', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T13:00:00.000Z'));
    vi.mocked(
      appointmentRepository.findAppointmentsForReminder,
    ).mockResolvedValue([
      {
        id: 'appointment-1',
        customerId: 'customer-1',
        appointmentDate: '2026-12-13',
        hour: 9,
      },
      {
        id: 'appointment-2',
        customerId: 'customer-2',
        appointmentDate: '2026-12-13',
        hour: 10,
      },
    ]);
    vi.mocked(appointmentRepository.createReminderNotification)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    await expect(appointmentService.sendDailyReminders()).resolves.toEqual({
      remindersCreated: 1,
    });
    expect(
      appointmentRepository.findAppointmentsForReminder,
    ).toHaveBeenCalledWith('2026-12-13');
    expect(
      appointmentRepository.createReminderNotification,
    ).toHaveBeenNthCalledWith(1, {
      appointmentId: 'appointment-1',
      appointmentDate: '2026-12-13',
    });
    expect(
      appointmentRepository.createReminderNotification,
    ).toHaveBeenNthCalledWith(2, {
      appointmentId: 'appointment-2',
      appointmentDate: '2026-12-13',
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
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      appointmentService.manageCustomerBooking({
        appointmentId: 'appointment-1',
        customerId: 'customer-1',
        change: { action: 'cancel' },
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
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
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
    });
  });

  test('rejects a slot unavailable to the therapist', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue(undefined);

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
  });

  test.each([
    ['Sunday', addCalendarDays(getCurrentWeekStart(), 13)],
    ['a past day', addCalendarDays(getCurrentWeekStart(), -7)],
  ])('rejects appointments on %s', async (_description, appointmentDate) => {
    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
    expect(appointmentRepository.createBooking).not.toHaveBeenCalled();
  });

  test('rejects a slot taken by a concurrent booking', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue(undefined);

    await expect(
      appointmentService.createBooking(
        { therapistId: 'therapist-1', appointmentDate, hour: 9 },
        'customer-1',
      ),
    ).rejects.toBeInstanceOf(AppointmentSlotUnavailableError);
  });
});
