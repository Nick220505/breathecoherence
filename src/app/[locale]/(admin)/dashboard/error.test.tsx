import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import DashboardError from './error';

afterEach(() => {
  cleanup();
});

describe('DashboardError', () => {
  test('explains the failure without its technical message and asks again', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <DashboardError
          error={new Error('relation "orders" does not exist')}
          retry={retry}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Something went wrong!')).toBeVisible();
    expect(
      screen.getByText('An unexpected error occurred. Please try again.'),
    ).toBeVisible();
    expect(screen.queryByText(/relation/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
