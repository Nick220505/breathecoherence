import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateUserDialog } from './create-user-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('CreateUserDialog', () => {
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

  test('renders dialog with form fields', () => {
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    expect(screen.getByText('addUser')).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/role/i)).toBeInTheDocument();
  });

  test('shows validation errors for empty fields', async () => {
    const user = userEvent.setup();
    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    const submitButton = screen.getByRole('button', { name: 'add' });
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
          name: 'John Doe',
          email: 'john@example.com',
          role: 'USER',
        }),
        { status: 200 },
      ),
    );

    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await user.type(screen.getByLabelText(/name/i), 'John Doe');
    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');

    const submitButton = screen.getByRole('button', { name: 'add' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'John Doe',
          email: 'john@example.com',
          password: 'password123',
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

    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await user.type(screen.getByLabelText(/name/i), 'John Doe');
    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');

    const submitButton = screen.getByRole('button', { name: 'add' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  test('resets form after successful submission', async () => {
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

    render(<CreateUserDialog open onOpenChange={mockOnOpenChange} />);

    await user.type(screen.getByLabelText(/name/i), 'John Doe');
    await user.type(screen.getByLabelText(/email/i), 'john@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');

    const submitButton = screen.getByRole('button', { name: 'add' });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });

    expect(screen.getByLabelText(/name/i)).toHaveValue('');
    expect(screen.getByLabelText(/email/i)).toHaveValue('');
    expect(screen.getByLabelText(/password/i)).toHaveValue('');
  });
});
