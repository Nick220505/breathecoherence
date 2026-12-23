import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { AppointmentsCard } from './appointments-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getBookedCounts: vi.fn(),
  },
}));

describe('AppointmentsCard', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('labels the upcoming and the current month appointments', async () => {
    vi.mocked(appointmentService.getBookedCounts).mockResolvedValue({
      upcoming: 4,
      currentMonth: 9,
    });

    render(await AppointmentsCard());

    expect(screen.getByText('upcoming').parentElement).toHaveTextContent('4');
    expect(screen.getByText('currentMonth').parentElement).toHaveTextContent(
      '9',
    );
  });
});
