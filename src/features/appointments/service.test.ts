import { beforeEach, describe, expect, test, vi } from 'vitest';

import { addCalendarDays, getCurrentWeekStart } from './dates';
import { AppointmentSlotUnavailableError } from './errors';
import { appointmentRepository } from './repository';
import { appointmentService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  appointmentRepository: {
    findSchedule: vi.fn(),
    findBookedSlotsForWeek: vi.fn(),
    findTherapistAppointmentsForWeek: vi.fn(),
    createBooking: vi.fn(),
    findPublicSchedules: vi.fn(),
  },
}));

describe('AppointmentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  test('books an available future slot without returning customer information', async () => {
    const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
    vi.mocked(appointmentRepository.createBooking).mockResolvedValue({
      id: 'appointment-1',
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      hour: 9,
      status: 'BOOKED',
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
      status: 'BOOKED',
    });
    expect(appointmentRepository.createBooking).toHaveBeenCalledWith({
      therapistId: 'therapist-1',
      customerId: 'customer-1',
      appointmentDate,
      dayOfWeek: 1,
      hour: 9,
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
