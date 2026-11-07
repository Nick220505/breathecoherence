import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { TherapistSchedule } from './therapist-schedule';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () =>
    Object.assign(
      (key: string, values?: Record<string, string>) =>
        values ? `${key}:${JSON.stringify(values)}` : key,
      { has: () => true },
    ),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const initialSchedule = [
  { dayOfWeek: 1, hour: 9, isAvailable: true },
  { dayOfWeek: 2, hour: 10, isAvailable: false },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('TherapistSchedule', () => {
  test('shows available and unavailable labels in read-only mode', () => {
    render(
      <TherapistSchedule
        initialSchedule={initialSchedule}
        isEditable={false}
      />,
    );

    expect(screen.getAllByText('available').length).toBeGreaterThan(0);
    expect(screen.getAllByText('unavailable').length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: /Monday 9:00/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('save')).not.toBeInTheDocument();
  });

  test('navigates between calendar weeks', async () => {
    const user = userEvent.setup();
    render(
      <TherapistSchedule
        initialSchedule={initialSchedule}
        isEditable={false}
      />,
    );

    const weekLabel = screen.getByText(/ - /);
    const initialLabel = weekLabel.textContent;

    await user.click(screen.getByRole('button', { name: 'nextWeek' }));

    expect(weekLabel.textContent).not.toBe(initialLabel);
  });

  test('toggles a slot and saves the therapist schedule', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(Response.json(initialSchedule));
    vi.stubGlobal('fetch', fetchMock);
    render(<TherapistSchedule initialSchedule={initialSchedule} isEditable />);

    const slot = screen.getByRole('button', { name: 'days.1 9:00' });
    expect(slot).toHaveAttribute('aria-pressed', 'true');

    await user.click(slot);
    expect(slot).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/schedule',
      expect.objectContaining({ method: 'PUT' }),
    );
    const request = fetchMock.mock.calls[0][1];
    expect(JSON.parse(request.body).slots).toHaveLength(60);
  });
});
