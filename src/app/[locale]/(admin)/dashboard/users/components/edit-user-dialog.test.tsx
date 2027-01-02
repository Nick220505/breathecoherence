import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';

import type { UserSummary } from '@/features/users/types';

import { EditUserDialog } from './edit-user-dialog';

const { mockUpdateUser, mockRefresh } = vi.hoisted(() => ({
  mockUpdateUser: vi.fn(),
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
  authClient: { admin: { updateUser: mockUpdateUser } },
}));

describe('EditUserDialog', () => {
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
    mockUpdateUser.mockResolvedValue({ data: {}, error: null });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('renders dialog with user data pre-filled', () => {
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    expect(screen.getByText('editUser')).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toHaveValue('John Doe');
    expect(screen.getByLabelText(/email/i)).toHaveValue('john@example.com');
  });

  test('shows validation errors for empty fields', async () => {
    const user = userEvent.setup();
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.clear(screen.getByLabelText(/name/i));
    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => {
      expect(screen.getByText(/validation.nameMin/i)).toBeInTheDocument();
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  test('updates the user, refreshes the page and closes the dialog', async () => {
    const user = userEvent.setup();
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const nameInput = screen.getByLabelText(/name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'John Updated');

    const emailInput = screen.getByLabelText(/email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'john.updated@example.com');

    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => {
      expect(mockUpdateUser).toHaveBeenCalledWith({
        userId: '1',
        data: {
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'USER',
        },
      });
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  test.each([
    'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
    'OwnAdminRoleError',
    'UserHasUpcomingAppointmentsError',
  ])('shows the translated %s error on failed submission', async (code) => {
    const user = userEvent.setup();
    mockUpdateUser.mockResolvedValueOnce({
      data: null,
      error: { code },
    });

    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(`errors.${code}`);
    });
    expect(mockOnOpenChange).not.toHaveBeenCalled();
  });

  test('marks the email that another account already uses', async () => {
    const user = userEvent.setup();
    mockUpdateUser.mockResolvedValueOnce({
      data: null,
      error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' },
    });
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'edit' }));

    const email = screen.getByLabelText('email');
    await waitFor(() => expect(email).toBeInvalid());
    expect(email).toHaveFocus();
  });

  test('closes dialog when cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'cancel' }));

    expect(mockOnOpenChange).toHaveBeenCalledWith(false, expect.anything());
  });

  test('disables submit button while update is in progress', async () => {
    const user = userEvent.setup();
    let resolveUpdate: (value: unknown) => void = () => {};
    mockUpdateUser.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpdate = resolve;
      }),
    );

    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const submitButton = screen.getByRole('button', { name: 'edit' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toBeDisabled();
    });

    resolveUpdate({ data: {}, error: null });

    await waitFor(() => {
      expect(submitButton).toBeEnabled();
    });
  });
});
