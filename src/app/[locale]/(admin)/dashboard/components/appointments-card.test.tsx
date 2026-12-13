import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';

import { AppointmentsCard } from './appointments-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/appointments/service', () => ({
  appointmentService: {
    getBookedCount: vi.fn(),
  },
}));

describe('AppointmentsCard', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders the booked appointment count', async () => {
    vi.mocked(appointmentService.getBookedCount).mockResolvedValue(4);

    const component = await AppointmentsCard();
    render(component);

    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('appointmentsLabel')).toBeInTheDocument();
    expect(appointmentService.getBookedCount).toHaveBeenCalledOnce();
  });
});
