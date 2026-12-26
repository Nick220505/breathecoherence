import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { ScheduleSlot } from './schedule-slot';

const renderSlot = (
  props: Partial<React.ComponentProps<typeof ScheduleSlot>>,
) => {
  const onSelect = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ScheduleSlot
        date="2027-01-04"
        hour={9}
        status="AVAILABLE"
        isBookable
        isDisabled={false}
        onSelect={onSelect}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { onSelect, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
});

describe('ScheduleSlot', () => {
  test('lets a customer choose a free hour, with its day and time', async () => {
    const { onSelect, user } = renderSlot({});

    await user.click(
      screen.getByRole('button', { name: 'Monday 9:00, Available' }),
    );

    expect(onSelect).toHaveBeenCalledOnce();
  });

  test('cannot be chosen while the hours are updated', async () => {
    const { onSelect, user } = renderSlot({ isDisabled: true });

    expect(screen.getByRole('button')).toBeDisabled();
    await user.click(screen.getByRole('button'));

    expect(onSelect).not.toHaveBeenCalled();
  });

  test.each([
    {
      person: 'a visitor sees a free hour',
      props: { isBookable: false },
      text: 'Available',
    },
    {
      person: 'nobody takes an hour of another customer',
      props: { status: 'BOOKED' as const },
      text: 'Occupied',
    },
    {
      person: 'nobody takes a blocked hour',
      props: { status: 'BLOCKED' as const },
      text: 'Unavailable',
    },
    {
      person: 'nobody takes an hour outside the schedule',
      props: { status: undefined },
      text: 'Unavailable',
    },
  ])('$person without a button', ({ props, text }) => {
    renderSlot(props);

    expect(screen.getByText(text)).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
