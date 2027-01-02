import { NextIntlClientProvider } from 'next-intl';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet';

const renderSheet = () =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Sheet>
        <SheetTrigger>Open cart</SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Cart</SheetTitle>
            <SheetDescription>Two products</SheetDescription>
          </SheetHeader>
          <SheetFooter>
            <SheetClose>Keep shopping</SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe('Sheet', () => {
  test('stays closed until it is asked for', async () => {
    const user = userEvent.setup();
    renderSheet();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open cart' }));

    expect(
      await screen.findByRole('dialog', { name: 'Cart' }),
    ).toHaveAccessibleDescription('Two products');
  });

  test.each(['Close', 'Keep shopping'])(
    'closes with the button "%s" and gives the focus back',
    async (name) => {
      const user = userEvent.setup();
      renderSheet();
      await user.click(screen.getByRole('button', { name: 'Open cart' }));

      await user.click(await screen.findByRole('button', { name }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      expect(screen.getByRole('button', { name: 'Open cart' })).toHaveFocus();
    },
  );

  test('closes with Escape', async () => {
    const user = userEvent.setup();
    renderSheet();
    await user.click(screen.getByRole('button', { name: 'Open cart' }));
    await screen.findByRole('dialog');

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test.each([
    ['top', 'top-0'],
    ['right', 'right-0'],
    ['bottom', 'bottom-0'],
    ['left', 'left-0'],
  ] as const)('opens from the %s', (side, position) => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Sheet defaultOpen>
          <SheetContent side={side}>
            <SheetTitle>Cart</SheetTitle>
          </SheetContent>
        </Sheet>
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole('dialog')).toHaveClass(position);
  });
});
