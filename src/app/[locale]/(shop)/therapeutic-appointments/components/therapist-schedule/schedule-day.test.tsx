import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { ScheduleDay } from './schedule-day';

const renderDay = (
  props: Partial<React.ComponentProps<typeof ScheduleDay>> = {},
) => {
  const onSelect = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ul>
        <ScheduleDay
          date="2027-01-04"
          hours={[9, 14]}
          isBookable
          isDisabled={false}
          onSelect={onSelect}
          {...props}
        />
      </ul>
    </NextIntlClientProvider>,
  );
  return { onSelect, user: userEvent.setup() };
};

afterEach(cleanup);

describe('ScheduleDay', () => {
  test('lets a customer choose an open hour, with its day and time', async () => {
    const { onSelect, user } = renderDay();
    expect(
      screen.getByRole('list', { name: 'Open hours on Monday' }),
    ).toBeVisible();

    await user.click(
      screen.getByRole('button', { name: 'Monday 14:00, Available' }),
    );

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(14);
  });

  test('cannot be chosen while the hours are updated', async () => {
    const { onSelect, user } = renderDay({ isDisabled: true });

    await user.click(screen.getAllByRole('button')[0]);

    expect(onSelect).not.toHaveBeenCalled();
  });

  test('shows the hours without a button to people who cannot book', () => {
    renderDay({ isBookable: false });

    expect(screen.getByText('09:00')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('says that a day has no open hours', () => {
    renderDay({ hours: [] });

    expect(screen.getByText('No open hours')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
