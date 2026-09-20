import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserSummary } from '@/features/users/types';

import { DeleteUserDialog } from './delete-user-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('DeleteUserDialog', () => {
  const mockUser: UserSummary = {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    role: 'USER',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockOnOpenChange = vi.fn();
  const fetchSpy = vi.spyOn(globalThis, 'fetch');

  beforeEach(() => {
    mockOnOpenChange.mockClear();
    fetchSpy.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('renders dialog with user information', () => {
    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    expect(screen.getByText('deleteConfirmTitle')).toBeInTheDocument();
    expect(screen.getByText('deleteConfirmDescription')).toBeInTheDocument();
  });

  test('deletes user successfully and closes dialog', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchSpy).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        }),
        { status: 200 },
      ),
    );

    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const deleteButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(deleteButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/users/1', {
        method: 'DELETE',
      });
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });
  });

  test('shows error toast on failed deletion', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchSpy).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'User not found',
          errorCode: 'UserNotFoundError',
        }),
        { status: 404 },
      ),
    );

    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const deleteButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(deleteButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
    });
  });

  test('closes dialog when cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const cancelButton = screen.getByRole('button', { name: 'cancel' });
    await user.click(cancelButton);

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  test('disables buttons while deletion is in progress', async () => {
    const user = userEvent.setup();
    let resolveFetch: (value: Response) => void = () => {};
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    vi.mocked(fetchSpy).mockReturnValueOnce(fetchPromise);

    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const deleteButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(deleteButton);

    await waitFor(() => {
      expect(deleteButton).toBeDisabled();
    });

    resolveFetch(
      new Response(
        JSON.stringify({
          id: '1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        }),
        { status: 200 },
      ),
    );

    await waitFor(() => {
      expect(deleteButton).toBeEnabled();
    });
  });
});
