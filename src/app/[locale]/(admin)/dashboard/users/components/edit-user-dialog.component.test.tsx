import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserSummary } from '@/features/users/types';

import { EditUserDialog } from './edit-user-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('EditUserDialog', () => {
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

    const nameInput = screen.getByLabelText(/name/i);
    await user.clear(nameInput);

    const submitButton = screen.getByRole('button', { name: 'edit' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/validation.nameMin/i)).toBeInTheDocument();
    });
  });

  test('submits form successfully and closes dialog', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchSpy).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: '1',
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'ADMIN',
        }),
        { status: 200 },
      ),
    );

    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const nameInput = screen.getByLabelText(/name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'John Updated');

    const emailInput = screen.getByLabelText(/email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'john.updated@example.com');

    const submitButton = screen.getByRole('button', { name: 'edit' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/users/1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: '1',
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'USER',
        }),
      });
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });
  });

  test('shows error message on failed submission', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchSpy).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'Email already exists',
          errorCode: 'EmailAlreadyExistsError',
        }),
        { status: 400 },
      ),
    );

    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const nameInput = screen.getByLabelText(/name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'John Updated');

    const emailInput = screen.getByLabelText(/email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'john.updated@example.com');

    const submitButton = screen.getByRole('button', { name: 'edit' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  test('closes dialog when cancel button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const cancelButton = screen.getByRole('button', { name: 'cancel' });
    await user.click(cancelButton);

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  test('disables submit button while update is in progress', async () => {
    const user = userEvent.setup();
    let resolveFetch: (value: Response) => void = () => {};
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    vi.mocked(fetchSpy).mockReturnValueOnce(fetchPromise);

    render(
      <EditUserDialog user={mockUser} open onOpenChange={mockOnOpenChange} />,
    );

    const submitButton = screen.getByRole('button', { name: 'edit' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(submitButton).toBeDisabled();
    });

    resolveFetch(
      new Response(
        JSON.stringify({
          id: '1',
          name: 'John Updated',
          email: 'john.updated@example.com',
          role: 'ADMIN',
        }),
        { status: 200 },
      ),
    );

    await waitFor(() => {
      expect(submitButton).toBeEnabled();
    });
  });
});
