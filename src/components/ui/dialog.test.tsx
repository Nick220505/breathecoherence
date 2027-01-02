import { NextIntlClientProvider } from 'next-intl';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

const renderDialog = () =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Dialog>
        <DialogTrigger>Open cart</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cart</DialogTitle>
            <DialogDescription>Two products</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose>Keep shopping</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe('Dialog', () => {
  test('stays closed until it is asked for', async () => {
    const user = userEvent.setup();
    renderDialog();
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
      renderDialog();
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
    renderDialog();
    await user.click(screen.getByRole('button', { name: 'Open cart' }));
    await screen.findByRole('dialog');

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('can leave out the close button of the corner', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Dialog defaultOpen>
          <DialogContent showCloseButton={false}>
            <DialogTitle>Saving</DialogTitle>
          </DialogContent>
        </Dialog>
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole('dialog', { name: 'Saving' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
