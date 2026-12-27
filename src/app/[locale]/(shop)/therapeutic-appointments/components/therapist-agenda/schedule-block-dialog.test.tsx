import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { ScheduleBlockDialog } from './schedule-block-dialog';

const openDialog = (
  props: Partial<React.ComponentProps<typeof ScheduleBlockDialog>> = {},
) => {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ScheduleBlockDialog
        date="2027-01-04"
        hour={9}
        dayHours={[9, 10, 11]}
        isBlocked={false}
        isSaving={false}
        open
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { onOpenChange, onConfirm, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
});

describe('ScheduleBlockDialog', () => {
  test.each([
    {
      isBlocked: false,
      title: 'Block this time',
      hourButton: 'Block this hour',
      dayButton: 'Block all free hours',
    },
    {
      isBlocked: true,
      title: 'Remove the block',
      hourButton: 'Unblock this hour',
      dayButton: 'Unblock the whole day',
    },
  ])(
    'changes one hour or the whole day: $title',
    async ({ isBlocked, title, hourButton, dayButton }) => {
      const { onConfirm, user } = openDialog({ isBlocked });
      expect(screen.getByRole('dialog', { name: title })).toHaveTextContent(
        'Monday, January 4, 2027, 09:00',
      );

      await user.click(screen.getByRole('button', { name: hourButton }));
      expect(onConfirm).toHaveBeenLastCalledWith([9]);

      await user.click(screen.getByRole('button', { name: dayButton }));
      expect(onConfirm).toHaveBeenLastCalledWith([9, 10, 11]);
    },
  );

  test('does not offer the whole day when only this hour is left', () => {
    openDialog({ dayHours: [9] });

    expect(
      screen.getByRole('button', { name: 'Block this hour' }),
    ).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Block all free hours' }),
    ).not.toBeInTheDocument();
  });

  test('cannot be changed or closed while it is saving', async () => {
    const { onOpenChange, onConfirm, user } = openDialog({ isSaving: true });

    for (const name of ['Cancel', 'Block all free hours', 'Block this hour']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    await user.keyboard('{Escape}');

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test.each(['Cancel', 'Close'])(
    'changes nothing with the button "%s"',
    async (name) => {
      const { onOpenChange, onConfirm, user } = openDialog();

      await user.click(screen.getByRole('button', { name }));

      expect(onOpenChange).toHaveBeenCalledOnce();
      expect(onConfirm).not.toHaveBeenCalled();
    },
  );
});
