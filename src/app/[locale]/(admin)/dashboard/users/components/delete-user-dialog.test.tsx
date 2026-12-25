import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';

import type { UserSummary } from '@/features/users/types';

import { DeleteUserDialog } from './delete-user-dialog';

const { mockRemoveUser, mockRefresh } = vi.hoisted(() => ({
  mockRemoveUser: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { admin: { removeUser: mockRemoveUser } },
}));

describe('DeleteUserDialog', () => {
  const mockUser: UserSummary = {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    role: 'USER',
    banned: false,
    banReason: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    mockOnOpenChange.mockClear();
    mockRemoveUser.mockResolvedValue({ data: { success: true }, error: null });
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

  test('removes the user, refreshes the page and closes the dialog', async () => {
    const user = userEvent.setup();
    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'confirmDelete' }));

    await waitFor(() => {
      expect(mockRemoveUser).toHaveBeenCalledWith({ userId: '1' });
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  test('shows the translated error when the user has orders', async () => {
    const user = userEvent.setup();
    mockRemoveUser.mockResolvedValueOnce({
      data: null,
      error: { code: 'UserHasOrdersError' },
    });

    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'confirmDelete' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('errors.UserHasOrdersError');
    });
    expect(mockOnOpenChange).not.toHaveBeenCalled();
  });

  test('closes dialog when cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'cancel' }));

    expect(mockOnOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  test('disables buttons while deletion is in progress', async () => {
    const user = userEvent.setup();
    let resolveRemove: (value: unknown) => void = () => {};
    mockRemoveUser.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRemove = resolve;
      }),
    );

    render(
      <DeleteUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const deleteButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(deleteButton);

    await waitFor(() => {
      expect(deleteButton).toBeDisabled();
    });

    resolveRemove({ data: { success: true }, error: null });

    await waitFor(() => {
      expect(deleteButton).toBeEnabled();
    });
  });
});
