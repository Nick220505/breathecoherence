import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';

import { CreateUserDialog } from './create-user-dialog';

const { mockCreateUser, mockRefresh } = vi.hoisted(() => ({
  mockCreateUser: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { admin: { createUser: mockCreateUser } },
}));

describe('CreateUserDialog', () => {
  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    mockOnOpenChange.mockClear();
    mockCreateUser.mockResolvedValue({ data: { user: {} }, error: null });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(screen.getByLabelText(/name/i), 'John Doe');
    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
  };

  test('renders dialog with form fields', () => {
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    expect(screen.getByText('addUser')).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/role/i)).toBeInTheDocument();
  });

  test('shows validation errors for empty fields', async () => {
    const user = userEvent.setup();
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => {
      expect(screen.getByText(/validation.nameMin/i)).toBeInTheDocument();
    });
    expect(mockCreateUser).not.toHaveBeenCalled();
  });

  test('creates a verified user, refreshes the page and closes the dialog', async () => {
    const user = userEvent.setup();
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => {
      expect(mockCreateUser).toHaveBeenCalledWith({
        name: 'John Doe',
        email: 'john@example.com',
        role: 'USER',
        data: { emailVerified: true },
      });
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  test('says when the account was created but the invitation was not sent', async () => {
    const user = userEvent.setup();
    mockCreateUser.mockResolvedValueOnce({
      data: null,
      error: { code: 'EmailNotSentError' },
    });
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(mockOnOpenChange).toHaveBeenCalledWith(false));
    expect(toast.warning).toHaveBeenCalledWith('createdTitle', {
      description: 'invitationNotSent',
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
  });

  test('shows the translated Better Auth error on failed submission', async () => {
    const user = userEvent.setup();
    mockCreateUser.mockResolvedValueOnce({
      data: null,
      error: { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' },
    });

    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'errors.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      );
    });
    const email = screen.getByLabelText('email');
    expect(email).toHaveAccessibleDescription(
      'errors.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
    );
    expect(email).toHaveFocus();
    expect(mockOnOpenChange).not.toHaveBeenCalled();
  });

  test('resets form after successful submission', async () => {
    const user = userEvent.setup();
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => {
      expect(screen.getByLabelText(/name/i)).toHaveValue('');
    });
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByLabelText(/email/i)).toHaveValue('');
  });
});
