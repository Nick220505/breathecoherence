import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { AppointmentsContent } from './appointments-content';

const { mockGetSession } = vi.hoisted(() => ({ mockGetSession: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getTranslations: () =>
    Promise.resolve(
      Object.assign((key: string) => key, {
        rich: (
          key: string,
          { link }: { link: (chunks: string) => ReactNode },
        ) => link(key),
      }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getPublicSchedules: vi.fn(),
    getSlotsForWeek: vi.fn(),
    getTherapistAppointmentsForWeek: vi.fn(),
  },
}));
vi.mock('./appointment-facts', () => ({ AppointmentFacts: () => null }));
vi.mock('./therapist-agenda', () => ({
  TherapistAgenda: ({ therapistId }: { therapistId: string }) => (
    <p>agenda of {therapistId}</p>
  ),
}));
vi.mock('./weekly-schedule-form', () => ({
  WeeklyScheduleForm: ({ schedule }: { schedule: unknown[] }) => (
    <p>weekly hours: {schedule.length}</p>
  ),
}));
vi.mock('./therapist-schedule', () => ({
  TherapistSchedule: ({
    therapistId,
    isBookable,
  }: {
    therapistId: string;
    isBookable: boolean;
  }) => <p>{`${therapistId} bookable: ${isBookable}`}</p>,
}));

afterEach(() => {
  cleanup();
});

describe('AppointmentsContent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(appointmentService.getPublicSchedules).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex Therapist',
        slots: [{ dayOfWeek: 1, hour: 9, isAvailable: true }],
      },
    ]);
    vi.mocked(appointmentService.getSlotsForWeek).mockResolvedValue([]);
    vi.mocked(
      appointmentService.getTherapistAppointmentsForWeek,
    ).mockResolvedValue([]);
  });

  test('lets a therapist without published hours define them', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-2', role: 'THERAPIST' },
    });

    render(await AppointmentsContent());

    expect(screen.getByText('agenda of therapist-2')).toBeInTheDocument();
    expect(screen.getByText('weekly hours: 0')).toBeInTheDocument();
    expect(screen.getByText('therapist-1 bookable: false')).toBeInTheDocument();
  });

  test('does not repeat the own schedule of a therapist', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'THERAPIST' },
    });

    render(await AppointmentsContent());

    expect(screen.getByText('weekly hours: 1')).toBeInTheDocument();
    expect(screen.queryByText(/bookable/)).not.toBeInTheDocument();
  });

  test('lets customers book without showing the therapist tools', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'customer-1', role: 'USER', name: 'Casey', email: 'c@e.com' },
    });

    render(await AppointmentsContent());

    expect(screen.getByText('therapist-1 bookable: true')).toBeInTheDocument();
    expect(screen.queryByText(/agenda of/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(
      appointmentService.getTherapistAppointmentsForWeek,
    ).not.toHaveBeenCalled();
  });

  test('asks the staff for the second step before showing its tools', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'therapist-1', role: 'USER' },
      isTwoStepSetupPending: true,
    });

    render(await AppointmentsContent());

    expect(screen.getByRole('link', { name: 'setUpTwoSteps' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(screen.getByText('therapist-1 bookable: false')).toBeInTheDocument();
    expect(screen.queryByText(/agenda of/)).not.toBeInTheDocument();
  });

  test('invites visitors to sign in before booking', async () => {
    mockGetSession.mockResolvedValue(null);

    render(await AppointmentsContent());

    expect(screen.getByRole('link', { name: 'signInToBook' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByText('therapist-1 bookable: false')).toBeInTheDocument();
  });

  test('tells visitors when no therapist has published hours', async () => {
    mockGetSession.mockResolvedValue(null);
    vi.mocked(appointmentService.getPublicSchedules).mockResolvedValue([]);

    render(await AppointmentsContent());

    expect(screen.getByText('empty')).toBeInTheDocument();
  });
});
