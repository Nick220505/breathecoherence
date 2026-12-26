import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { updateScheduleSchema } from '@/features/appointments/validators';

import { WeeklyScheduleForm } from './weekly-schedule-form';

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const fetchMock = vi.fn();

const getSavedSlots = () => {
  const body: unknown = JSON.parse(fetchMock.mock.calls[0][1].body);
  return updateScheduleSchema.parse(body).slots;
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockImplementation(async () => Response.json([]));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('WeeklyScheduleForm', () => {
  test('saves the changed hours for the five working days', async () => {
    const user = userEvent.setup();
    render(
      <WeeklyScheduleForm
        schedule={[
          { dayOfWeek: 1, hour: 9, isAvailable: true },
          { dayOfWeek: 2, hour: 10, isAvailable: false },
        ]}
      />,
    );

    const mondayAtNine = screen.getByRole('button', { name: 'days.1 9:00' });
    const fridayAtSixteen = screen.getByRole('button', {
      name: 'days.5 16:00',
    });
    expect(mondayAtNine).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();

    await user.click(mondayAtNine);
    await user.click(fridayAtSixteen);
    expect(mondayAtNine).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('saved'));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/schedule',
      expect.objectContaining({ method: 'PUT' }),
    );
    const savedSlots = getSavedSlots();
    expect(savedSlots).toHaveLength(50);
    expect(savedSlots.filter((slot) => slot.isAvailable)).toEqual([
      { dayOfWeek: 5, hour: 16, isAvailable: true },
    ]);
    expect(mockRefresh).toHaveBeenCalledOnce();
    expect(await screen.findByRole('button', { name: 'save' })).toBeDisabled();
  });

  test('proposes the whole workday to a therapist without published hours', async () => {
    const user = userEvent.setup();
    render(<WeeklyScheduleForm schedule={[]} />);

    expect(screen.getByText('notSavedYet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() =>
      expect(screen.queryByText('notSavedYet')).not.toBeInTheDocument(),
    );
    expect(getSavedSlots().every((slot) => slot.isAvailable)).toBe(true);
  });

  test('keeps the changes when saving fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(
      Response.json({ error: 'Failed' }, { status: 500 }),
    );
    render(
      <WeeklyScheduleForm
        schedule={[{ dayOfWeek: 1, hour: 9, isAvailable: true }]}
      />,
    );

    const mondayAtNine = screen.getByRole('button', { name: 'days.1 9:00' });
    await user.click(mondayAtNine);
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('saveError'));
    expect(mondayAtNine).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByRole('button', { name: 'save' })).toBeEnabled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
