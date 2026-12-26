import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './alert-dialog';
import { Button } from './button';

const onDelete = vi.fn();

function DeleteDialog() {
  return (
    <AlertDialog defaultOpen>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Olive?</AlertDialogTitle>
          <AlertDialogDescription>
            This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <Button onClick={onDelete}>Delete</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const waitUntilClosed = () =>
  waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AlertDialog', () => {
  test('announces the question with its explanation', () => {
    render(<DeleteDialog />);

    expect(
      screen.getByRole('alertdialog', { name: 'Delete Olive?' }),
    ).toHaveAccessibleDescription('This cannot be undone.');
  });

  test('closes without doing anything when it is cancelled', async () => {
    const user = userEvent.setup();
    render(<DeleteDialog />);

    await user.click(screen.getByRole('button', { name: 'Keep it' }));

    await waitUntilClosed();
    expect(onDelete).not.toHaveBeenCalled();
  });

  test('closes with Escape', async () => {
    const user = userEvent.setup();
    render(<DeleteDialog />);

    await user.keyboard('{Escape}');

    await waitUntilClosed();
  });

  test('stays open until the action finishes', async () => {
    const user = userEvent.setup();
    render(<DeleteDialog />);

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onDelete).toHaveBeenCalledOnce();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
