import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AgendaToolbar } from './agenda-toolbar';

const renderToolbar = (isDayView: boolean) => {
  const onDaySelect = vi.fn();
  const onWeekSelect = vi.fn();
  const onTodaySelect = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AgendaToolbar
        isDayView={isDayView}
        onDaySelect={onDaySelect}
        onWeekSelect={onWeekSelect}
        onTodaySelect={onTodaySelect}
      />
    </NextIntlClientProvider>,
  );
  return { onDaySelect, onWeekSelect, onTodaySelect, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
});

describe('AgendaToolbar', () => {
  test.each([
    { isDayView: true, pressed: 'Day', other: 'Week' },
    { isDayView: false, pressed: 'Week', other: 'Day' },
  ])(
    'says that the agenda shows the view "$pressed"',
    ({ isDayView, pressed, other }) => {
      renderToolbar(isDayView);

      const views = within(screen.getByRole('group', { name: 'Agenda view' }));
      expect(
        views.getByRole('button', { name: pressed, pressed: true }),
      ).toBeVisible();
      expect(
        views.getByRole('button', { name: other, pressed: false }),
      ).toBeVisible();
    },
  );

  test('asks for the view or the day that the therapist chooses', async () => {
    const { onDaySelect, onWeekSelect, onTodaySelect, user } =
      renderToolbar(false);

    await user.click(screen.getByRole('button', { name: 'Day' }));
    expect(onDaySelect).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Week' }));
    expect(onWeekSelect).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(onTodaySelect).toHaveBeenCalledOnce();
    expect(onDaySelect).toHaveBeenCalledOnce();
  });
});
