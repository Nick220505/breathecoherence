import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';

import { ConfirmDeleteDialog } from './confirm-delete-dialog';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

afterEach(cleanup);

test('waits for the deletion and cannot start it twice', async () => {
  const user = userEvent.setup();
  const { promise, resolve } = Promise.withResolvers<void>();
  const onConfirm = vi.fn(() => promise);
  render(
    <ConfirmDeleteDialog
      open
      title="Delete category"
      description="This cannot be undone"
      onConfirm={onConfirm}
    />,
  );

  expect(
    screen.getByRole('alertdialog', { name: 'Delete category' }),
  ).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'confirmDelete' }));

  const deleting = await screen.findByRole('button', { name: 'deleting' });
  expect(deleting).toBeDisabled();
  expect(screen.getByRole('button', { name: 'cancel' })).toBeDisabled();

  await user.click(deleting);
  expect(onConfirm).toHaveBeenCalledOnce();

  resolve();
  expect(
    await screen.findByRole('button', { name: 'confirmDelete' }),
  ).toBeEnabled();
});

test('starts on the cancel button and ignores a click outside', async () => {
  const user = userEvent.setup();
  const onOpenChange = vi.fn();
  render(
    <ConfirmDeleteDialog
      open
      title="Delete category"
      description="This cannot be undone"
      onConfirm={vi.fn()}
      onOpenChange={onOpenChange}
    />,
  );

  const cancel = screen.getByRole('button', { name: 'cancel' });
  await waitFor(() => expect(cancel).toHaveFocus());

  await user.pointer({
    keys: '[MouseLeft]',
    target: document.querySelector('[data-slot=alert-dialog-overlay]')!,
  });
  expect(onOpenChange).not.toHaveBeenCalled();

  await user.click(cancel);
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(
    false,
    expect.anything(),
  );
});

test('returns to the button that opened it', async () => {
  const user = userEvent.setup();
  const DeleteButton = () => {
    const [open, setOpen] = useState(false);

    return (
      <>
        <button onClick={() => setOpen(true)}>open</button>
        <ConfirmDeleteDialog
          open={open}
          title="Delete category"
          description="This cannot be undone"
          onConfirm={vi.fn()}
          onOpenChange={setOpen}
        />
      </>
    );
  };
  render(<DeleteButton />);

  await user.click(screen.getByRole('button', { name: 'open' }));
  await user.keyboard('{Escape}');

  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'open' })).toHaveFocus(),
  );
});
