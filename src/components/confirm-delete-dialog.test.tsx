import { cleanup, render, screen } from '@testing-library/react';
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

  expect(screen.getByRole('dialog', { name: 'Delete category' })).toBeVisible();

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
