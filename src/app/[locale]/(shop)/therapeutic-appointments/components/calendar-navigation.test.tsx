import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CalendarNavigation } from './calendar-navigation';

afterEach(() => {
  cleanup();
});

describe('CalendarNavigation', () => {
  test('moves back and forward with buttons that say where they go', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(
      <CalendarNavigation
        previousLabel="Previous week"
        nextLabel="Next week"
        onPrevious={onPrevious}
        onNext={onNext}
      >
        <h2>January 4 - 8</h2>
      </CalendarNavigation>,
    );

    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(onNext).toHaveBeenCalledOnce();
    expect(onPrevious).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(onPrevious).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
    expect(
      screen.getByRole('heading', { name: 'January 4 - 8' }),
    ).toBeVisible();
  });

  test('stops at the first and at the last week', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    const { rerender } = render(
      <CalendarNavigation
        previousLabel="Previous week"
        nextLabel="Next week"
        isPreviousDisabled
        onPrevious={onMove}
        onNext={vi.fn()}
      >
        <span />
      </CalendarNavigation>,
    );
    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled();

    rerender(
      <CalendarNavigation
        previousLabel="Previous week"
        nextLabel="Next week"
        isNextDisabled
        onPrevious={vi.fn()}
        onNext={onMove}
      >
        <span />
      </CalendarNavigation>,
    );
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeEnabled();

    expect(onMove).not.toHaveBeenCalled();
  });
});
